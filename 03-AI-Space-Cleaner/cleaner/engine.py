from __future__ import annotations

import hashlib
import json
import os
import secrets
import stat
import threading
import time
from collections import Counter
from dataclasses import dataclass, field, replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from .rules import Policy, Rule, build_rules
from .system import (Environment, RISK_NAMES, absolute, empty_recycle_bin, is_reparse,
                     path_key, recycle_info, recycle_paths, tool_processes, within)


class InputError(ValueError):
    pass


class StopScan(Exception):
    pass


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def checked_int(value, default: int, low: int, high: int, name: str) -> int:
    if value is None:
        return default
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise InputError(f"{name} must be an integer between {low} and {high}")
    return value


@dataclass(frozen=True)
class Options:
    mode: str = "fast"
    cache_days: int = 7
    history_days: int = 30
    large_mb: int = 256
    max_files: int = 500000
    include_system: bool = False
    custom_paths: tuple[str, ...] = ()

    @classmethod
    def parse(cls, body: dict) -> "Options":
        mode = body.get("mode", "fast")
        if mode not in {"fast", "deep"}:
            raise InputError("Scan mode must be fast or deep")
        include = body.get("include_system", False)
        if not isinstance(include, bool):
            raise InputError("include_system must be a boolean")
        custom = body.get("custom_paths", [])
        if (not isinstance(custom, list) or len(custom) > 12
                or not all(isinstance(p, str) and 0 < len(p) <= 2000 for p in custom)):
            raise InputError("custom_paths must be a list of up to 12 non-empty paths")
        return cls(mode, checked_int(body.get("cache_days"), 7, 0, 3650, "Cache retention days"),
                   checked_int(body.get("history_days"), 30, 0, 3650, "History retention days"),
                   checked_int(body.get("large_mb"), 256, 1, 1048576, "Large file threshold MB"),
                   checked_int(body.get("max_files"), 500000, 100, 5000000, "Max file limit"), include, tuple(custom))


@dataclass(frozen=True, slots=True)
class Record:
    path: Path
    size: int
    mtime_ns: int
    inode: int
    device: int
    directory: bool = False

    @classmethod
    def make(cls, path: Path, st: os.stat_result) -> "Record":
        # Windows DirEntry.stat reports zero inode/device IDs. Fetch real IDs once
        # so later Path.lstat verification does not reject every unchanged file.
        if os.name == "nt" and (st.st_ino == 0 or st.st_dev == 0):
            st = path.lstat()
        directory = stat.S_ISDIR(st.st_mode)
        return cls(path, 0 if directory else st.st_size, st.st_mtime_ns, st.st_ino, st.st_dev, directory)

    def unchanged(self, st: os.stat_result, check_time: bool = True) -> bool:
        right_type = stat.S_ISDIR(st.st_mode) if self.directory else stat.S_ISREG(st.st_mode)
        return (not is_reparse(st) and right_type and st.st_dev == self.device and st.st_ino == self.inode
                and (self.directory or st.st_size == self.size)
                and (not check_time or st.st_mtime_ns == self.mtime_ns))


@dataclass(slots=True)
class Item:
    id: str
    path: Path
    anchor: Path
    rule: Rule
    risk: int
    size: int
    mtime_ns: int
    records: tuple[Record, ...] = ()
    directories: tuple[Record, ...] = ()
    deletable: bool = True
    block_reason: str = ""
    recent: bool = False
    action: str = "files"
    state: str = "ready"
    recycle_count: int = 0

    def public(self) -> dict:
        return {"id": self.id, "path": str(self.path), "category": self.rule.key, "label": self.rule.label,
                "risk": self.risk, "risk_name": RISK_NAMES[self.risk], "size": self.size,
                "mtime": datetime.fromtimestamp(self.mtime_ns / 1e9, timezone.utc).isoformat(),
                "file_count": len(self.records), "deletable": self.deletable and self.state == "ready",
                "reason": self.block_reason or self.rule.reason, "recent": self.recent,
                "action": self.action, "state": self.state, "recycle_count": self.recycle_count}


class Scan:
    def __init__(self, env: Environment, options: Options):
        self.id = secrets.token_urlsafe(18)
        self.env, self.options = env, options
        self.rules = {r.key: r for r in build_rules(env)}
        if options.custom_paths:
            roots = tuple(absolute(path) for path in options.custom_paths)
            if any(not within(path, env.drive) or path_key(path) == path_key(env.drive) for path in roots):
                raise InputError("Custom directories must be inside C: drive and not the drive root")
            self.rules["custom-data"] = replace(self.rules["custom-data"], roots=roots)
        self.policy = Policy(env)
        self.items: dict[str, Item] = {}
        self.path_ids: dict[str, str] = {}
        self.categories = {key: {**rule.public(), "risk_name": RISK_NAMES[rule.risk], "total_bytes": 0,
                                "eligible_bytes": 0, "recent_bytes": 0, "blocked_bytes": 0,
                                "item_count": 0, "deletable_count": 0, "missing_roots": [], "off_drive_roots": []}
                           for key, rule in self.rules.items()}
        self.lock = threading.RLock()
        self.cancel = threading.Event()
        self.status = "running"
        self.started, self.finished = now_iso(), None
        self.current = "Preparing scan"
        self.file_count, self.dir_count, self.skipped = 0, 0, 0
        self.issues: list[dict] = []
        self.issue_counts: Counter = Counter()
        self.usage: Counter = Counter()
        self.seen_scanned: set[str] = set()
        self.complete_roots: set[str] = set()
        self.truncated = False
        self.error = ""
        self.start_time = time.time()
        self.processes = [] if env.demo else tool_processes()

    def summary(self) -> dict:
        with self.lock:
            cats = [dict(value) for value in self.categories.values()]
            return {"id": self.id, "type": "scan", "status": self.status, "started": self.started,
                    "finished": self.finished, "current": self.current, "file_count": self.file_count,
                    "dir_count": self.dir_count, "skipped": self.skipped, "truncated": self.truncated,
                    "error": self.error, "issue_counts": dict(self.issue_counts), "issues": list(self.issues),
                    "categories": cats, "total_bytes": sum(c["total_bytes"] for c in cats),
                    "eligible_bytes": sum(c["eligible_bytes"] for c in cats),
                    "deletable_count": sum(c["deletable_count"] for c in cats),
                    "scanned_bytes": sum(self.usage.values()),
                    "usage": [{"path": p, "bytes": b} for p, b in self.usage.most_common(18)],
                    "processes": self.processes, "options": self.options.__dict__, "demo": self.env.demo}

    def issue(self, path: Path, kind: str, reason: str):
        with self.lock:
            self.skipped += 1
            self.issue_counts[kind] += 1
            if len(self.issues) < 80:
                self.issues.append({"path": str(path), "kind": kind, "reason": reason})

    def checkpoint(self):
        if self.cancel.is_set():
            raise StopScan()
        if self.file_count >= self.options.max_files:
            self.truncated = True
            self.cancel.set()
            raise StopScan()

    def no_links(self, path: Path) -> os.stat_result:
        path = absolute(path)
        if not within(path, self.env.drive):
            raise InputError("Path escapes C: drive boundary")
        relative = path.relative_to(self.env.drive)
        cursor = self.env.drive
        root_stat = cursor.lstat()
        if is_reparse(root_stat):
            raise InputError("Drive root is a reparse point")
        st = root_stat
        for part in relative.parts:
            cursor /= part
            st = cursor.lstat()
            if is_reparse(st):
                raise InputError("Skipped symlink, junction, or reparse point")
        if not within(path.resolve(strict=True), self.env.drive.resolve(strict=True)):
            raise InputError("Resolved path escapes scan boundary")
        return st

    def usage_bucket(self, path: Path) -> str:
        if within(path, self.env.home):
            parts = path.relative_to(self.env.home).parts
            depth = 4 if parts and parts[0].casefold() == "appdata" else 1
            return str(self.env.home.joinpath(*parts[:min(depth, max(1, len(parts) - 1))]))
        parts = path.relative_to(self.env.drive).parts
        return str(self.env.drive / (parts[0] if len(parts) > 1 else "Root files"))

    def count_record(self, record: Record):
        key = path_key(record.path)
        with self.lock:
            if key in self.seen_scanned:
                return
            self.seen_scanned.add(key)
            self.file_count += 1
            self.usage[self.usage_bucket(record.path)] += record.size
            if self.file_count % 128 == 0:
                self.current = str(record.path)

    def age_days(self, rule: Rule) -> int:
        if rule.age == "history":
            return self.options.history_days
        if rule.age == "cache":
            return self.options.cache_days
        return 0

    def blocked_process(self, rule: Rule) -> str:
        for term in rule.requires_closed:
            names = [name for name in self.processes if term in name.casefold()]
            if names:
                return "Quit " + ", ".join(names) + " and rescan"
        return ""

    def add_item(self, rule: Rule, path: Path, anchor: Path, records: tuple[Record, ...],
                 directories: tuple[Record, ...] = (), action="files", force_reason="", recycle_size=0,
                 recycle_count=0):
        key = path_key(path)
        with self.lock:
            if key in self.path_ids:
                return
        size = sum(record.size for record in records) if action != "recycle" else recycle_size
        mtime = max((r.mtime_ns for r in (*records, *directories)), default=int(self.start_time * 1e9))
        blocked = force_reason or ("" if action == "recycle" else self.policy.reason(path, rule)) or ""
        if not blocked:
            for record in records:
                blocked = self.policy.reason(record.path, rule) or ""
                if blocked:
                    break
        risk = 6 if blocked and not force_reason.startswith("Quit ") else rule.risk
        if rule.risk == 6:
            risk = 6
            blocked = rule.reason
        days = self.age_days(rule)
        recent = bool(days and mtime > (self.start_time - days * 86400) * 1e9)
        process_reason = self.blocked_process(rule)
        if not blocked and process_reason:
            blocked = process_reason
        reason = blocked or (f"Retained (modified within {days}d); set retention to 0 to include" if recent else "")
        deletable = not blocked and not recent and risk < 6
        item_id = hashlib.sha256(f"{rule.key}|{key}".encode()).hexdigest()[:24]
        item = Item(item_id, path, anchor, rule, risk, size, mtime, records, directories, deletable,
                    reason, recent, action, recycle_count=recycle_count)
        with self.lock:
            self.items[item_id] = item
            self.path_ids[key] = item_id
            category = self.categories[rule.key]
            category["total_bytes"] += size
            category["item_count"] += 1
            if deletable:
                category["eligible_bytes"] += size
                category["deletable_count"] += 1
            elif recent and not blocked:
                category["recent_bytes"] += size
            else:
                category["blocked_bytes"] += size

    def walk(self, root: Path, empty_temps=False) -> Iterator[Record]:
        stack = [root]
        while stack:
            self.checkpoint()
            folder = stack.pop()
            with self.lock:
                self.current = str(folder)
                self.dir_count += 1
            try:
                with os.scandir(folder) as iterator:
                    found = False
                    for entry in iterator:
                        self.checkpoint()
                        found = True
                        path = absolute(entry.path)
                        try:
                            st = entry.stat(follow_symlinks=False)
                            if is_reparse(st):
                                self.issue(path, "reparse", "Skipped junction, symlink, or cloud placeholder")
                            elif stat.S_ISDIR(st.st_mode):
                                stack.append(path)
                            elif stat.S_ISREG(st.st_mode):
                                record = Record.make(path, st)
                                self.count_record(record)
                                yield record
                        except OSError as exc:
                            self.issue(path, "access", str(exc))
                    if not found and empty_temps and path_key(folder) != path_key(root):
                        st = folder.lstat()
                        self.add_item(self.rules["empty-dirs"], folder, root, (), (Record.make(folder, st),), action="empty")
            except OSError as exc:
                self.issue(folder, "access", str(exc))

    def scan_tree(self, rule: Rule, root: Path, anchor: Path):
        before_skipped = self.skipped
        try:
            st = self.no_links(root)
            if not stat.S_ISDIR(st.st_mode):
                return
            records: list[Record] = []
            directories: list[Record] = []
            stack = [root]
            while stack:
                self.checkpoint()
                folder = stack.pop()
                with self.lock:
                    self.current = str(folder)
                    self.dir_count += 1
                try:
                    directories.append(Record.make(folder, folder.lstat()))
                    with os.scandir(folder) as entries:
                        for entry in entries:
                            self.checkpoint()
                            path = absolute(entry.path)
                            try:
                                st = entry.stat(follow_symlinks=False)
                                if is_reparse(st):
                                    self.issue(path, "reparse", "Reparse point inside tree; whole unit locked")
                                    continue
                                if stat.S_ISDIR(st.st_mode):
                                    stack.append(path)
                                elif stat.S_ISREG(st.st_mode):
                                    record = Record.make(path, st)
                                    self.count_record(record)
                                    records.append(record)
                                else:
                                    self.issue(path, "special", "Non-regular file inside tree; whole unit locked")
                            except OSError as exc:
                                self.issue(path, "access", str(exc))
                except OSError as exc:
                    self.issue(folder, "access", str(exc))
            reason = "Incomplete tree scan or reparse link detected; whole unit locked" if self.skipped > before_skipped else ""
            self.add_item(rule, root, anchor, tuple(records), tuple(directories), "tree", reason)
            if not reason:
                self.complete_roots.add(path_key(root))
        except (OSError, InputError) as exc:
            self.issue(root, "access", str(exc))

    def scan_rule(self, rule: Rule):
        if rule.mode == "recycle":
            if self.env.demo:
                return
            try:
                info = recycle_info(self.env.drive)
                if info["count"]:
                    self.add_item(rule, self.env.drive / "$Recycle.Bin", self.env.drive, (), action="recycle",
                                  recycle_size=info["bytes"], recycle_count=info["count"])
            except OSError as exc:
                self.issue(self.env.drive / "$Recycle.Bin", "access", str(exc))
            return
        for root in rule.roots:
            self.checkpoint()
            if not within(root, self.env.drive):
                self.categories[rule.key]["off_drive_roots"].append(str(root))
                continue
            try:
                st = self.no_links(root)
            except FileNotFoundError:
                self.categories[rule.key]["missing_roots"].append(str(root))
                continue
            except (OSError, InputError) as exc:
                self.issue(root, "access", str(exc))
                continue
            if stat.S_ISREG(st.st_mode):
                if rule.matches(root.name):
                    record = Record.make(root, st)
                    self.count_record(record)
                    self.add_item(rule, root, root.parent, (record,))
                continue
            if not stat.S_ISDIR(st.st_mode):
                continue
            if rule.mode == "trees":
                try:
                    with os.scandir(root) as entries:
                        for entry in entries:
                            if rule.matches(entry.name):
                                entry_stat = entry.stat(follow_symlinks=False)
                                if not is_reparse(entry_stat) and stat.S_ISDIR(entry_stat.st_mode):
                                    self.scan_tree(rule, absolute(entry.path), root)
                                elif is_reparse(entry_stat):
                                    self.issue(Path(entry.path), "reparse", "Skipped directory junction")
                except OSError as exc:
                    self.issue(root, "access", str(exc))
            elif rule.recursive:
                before_skipped = self.skipped
                for record in self.walk(root, empty_temps=rule.key in {"user-temp", "windows-temp", "codex-cache"}):
                    if rule.matches(record.path.name):
                        self.add_item(rule, record.path, root, (record,))
                if self.skipped == before_skipped and rule.patterns == ("*",):
                    self.complete_roots.add(path_key(root))
            else:
                try:
                    with os.scandir(root) as entries:
                        for entry in entries:
                            self.checkpoint()
                            if not rule.matches(entry.name):
                                continue
                            st = entry.stat(follow_symlinks=False)
                            if is_reparse(st):
                                self.issue(Path(entry.path), "reparse", "Skipped symlink")
                            elif stat.S_ISREG(st.st_mode):
                                record = Record.make(absolute(entry.path), st)
                                self.count_record(record)
                                self.add_item(rule, record.path, root, (record,))
                except OSError as exc:
                    self.issue(root, "access", str(exc))

    def deep_scan(self):
        stack = [(self.env.drive, 0)]
        system_roots = tuple(self.env.drive / name for name in (
            "Windows", "Program Files", "Program Files (x86)", "ProgramData", "$Recycle.Bin",
            "System Volume Information", "Recovery", "Windows.old"))
        cache_names = {"__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache", ".cache-eslint"}
        dependency_names = {"node_modules", ".venv", "venv"}
        while stack:
            self.checkpoint()
            folder, depth = stack.pop()
            if depth > 96:
                self.issue(folder, "depth", "Exceeded max directory depth")
                continue
            if path_key(folder) in self.complete_roots:
                continue
            if not self.options.include_system and folder in system_roots:
                continue
            with self.lock:
                self.current = str(folder)
                self.dir_count += 1
            try:
                with os.scandir(folder) as entries:
                    for entry in entries:
                        self.checkpoint()
                        path = absolute(entry.path)
                        try:
                            st = entry.stat(follow_symlinks=False)
                            if is_reparse(st):
                                self.issue(path, "reparse", "Deep scan skips reparse points")
                                continue
                            if stat.S_ISDIR(st.st_mode):
                                name = path.name.casefold()
                                if path_key(path) in self.complete_roots:
                                    continue
                                if name in cache_names | dependency_names and not self.policy.reason(path, self.rules["project-deps"]):
                                    key = "build-cache" if name in cache_names else "project-deps"
                                    self.scan_tree(replace(self.rules[key], roots=(path,)), path, path.parent)
                                else:
                                    stack.append((path, depth + 1))
                            elif stat.S_ISREG(st.st_mode):
                                record = Record.make(path, st)
                                self.count_record(record)
                                if st.st_size >= self.options.large_mb * 1024 * 1024 and path_key(path) not in self.path_ids:
                                    key = "protected-system" if self.policy.reason(path, self.rules["large-files"]) else "large-files"
                                    rule = replace(self.rules[key], roots=(path,))
                                    self.add_item(rule, path, path.parent, (record,))
                        except OSError as exc:
                            self.issue(path, "access", str(exc))
            except OSError as exc:
                self.issue(folder, "access", str(exc))

    def run(self):
        try:
            for rule in self.rules.values():
                self.scan_rule(rule)
            if self.options.mode == "deep":
                self.deep_scan()
            self.status = "completed"
        except StopScan:
            self.status = "limited" if self.truncated else "cancelled"
        except Exception as exc:
            self.status = "error"
            self.error = f"{type(exc).__name__}: {exc}"
        finally:
            self.finished = now_iso()
            self.current = "Scan complete"

    def query_items(self, category="", risk=None, search="", page=1, page_size=80, group="", sort="size_desc") -> dict:
        page = checked_int(page, 1, 1, 1000000, "Page")
        page_size = checked_int(page_size, 80, 1, 200, "Page size")
        if risk is not None and risk not in range(7):
            raise InputError("Risk filter must be between 0 and 6")
        with self.lock:
            items = [item for item in self.items.values() if (not category or item.rule.key == category)
                     and (risk is None or item.risk == risk)
                     and (not group or item.rule.group == group)
                     and (not search or search.casefold() in str(item.path).casefold())]
            if sort == "size_asc":
                items.sort(key=lambda item: (item.size, str(item.path)))
            elif sort == "name_asc":
                items.sort(key=lambda item: (item.path.name.casefold(), -item.size))
            elif sort == "risk_desc":
                items.sort(key=lambda item: (-item.risk, -item.size, str(item.path)))
            else:
                items.sort(key=lambda item: (-item.size, str(item.path)))
            start = (page - 1) * page_size
            return {"items": [item.public() for item in items[start:start + page_size]], "total": len(items),
                    "page": page, "page_size": page_size}

    def select(self, selection: dict) -> tuple[Item, ...]:
        if self.status == "running":
            raise InputError("Wait for scan completion or cancel first")
        if not isinstance(selection, dict):
            raise InputError("Invalid selection payload")
        def ids(name: str) -> set[str]:
            value = selection.get(name, [])
            if not isinstance(value, list) or len(value) > 500000 or not all(isinstance(i, str) for i in value):
                raise InputError("Invalid selection list")
            return set(value)
        categories, direct, excluded = ids("categories"), ids("items"), ids("exclude_items")
        if categories - self.rules.keys() or (direct | excluded) - self.items.keys():
            raise InputError("Selection contains items from another scan")
        if any(self.rules[c].risk == 6 for c in categories):
            raise InputError("Protected items cannot be selected")
        if any(not self.items[i].deletable or self.items[i].state != "ready" for i in direct):
            raise InputError("Selected items changed, retained, or protected; please rescan")
        return tuple(item for item in self.items.values() if item.id not in excluded
                     and (item.rule.key in categories or item.id in direct)
                     and item.deletable and item.state == "ready" and item.risk < 6)

    def mark_attempted(self, item: Item, state: str):
        with self.lock:
            if item.deletable and item.state == "ready":
                category = self.categories[item.rule.key]
                category["eligible_bytes"] = max(0, category["eligible_bytes"] - item.size)
                category["deletable_count"] = max(0, category["deletable_count"] - 1)
            item.state = state
            item.deletable = False


def validate_record(scan: Scan, item: Item, record: Record, check_time=True) -> os.stat_result:
    if not within(record.path, item.anchor) or path_key(record.path) == path_key(item.anchor):
        raise InputError("Deletion target escapes item boundary")
    reason = scan.policy.reason(record.path, item.rule)
    if reason:
        raise InputError(reason)
    st = scan.no_links(record.path)
    if not record.unchanged(st, check_time):
        raise InputError("File or directory changed after scan; skipped")
    anchor = item.anchor.resolve(strict=True)
    if not within(record.path.resolve(strict=True), anchor):
        raise InputError("Resolved path escapes scanned directory")
    return st


class Cleanup:
    def __init__(self, scan: Scan, items: tuple[Item, ...], method: str, log_dir: Path):
        self.id = secrets.token_urlsafe(18)
        self.scan, self.items, self.method = scan, items, method
        self.cancel = threading.Event()
        self.lock = threading.RLock()
        self.status = "running"
        self.started, self.finished = now_iso(), None
        self.current = "Preparing cleanup"
        self.total = sum(len(i.records) if i.action not in {"empty", "recycle"} else 1 for i in items)
        self.processed = self.removed = self.failed = self.changed = 0
        self.removed_bytes = 0
        self.logs: list[dict] = []
        self.error = ""
        self.before_disk = scan.env.disk_usage()
        self.after_disk = None
        log_dir.mkdir(parents=True, exist_ok=True)
        self.log_path = log_dir / f"cleanup-{datetime.now().strftime('%Y%m%d-%H%M%S')}-{self.id[:8]}.jsonl"
        self._log_handle = None

    def summary(self) -> dict:
        with self.lock:
            delta = None if self.after_disk is None else self.after_disk["free"] - self.before_disk["free"]
            return {"id": self.id, "type": "cleanup", "status": self.status, "started": self.started,
                    "finished": self.finished, "method": self.method, "current": self.current,
                    "total": self.total, "processed": self.processed, "removed": self.removed,
                    "failed": self.failed, "changed": self.changed, "removed_bytes": self.removed_bytes,
                    "free_delta": delta, "logs": list(self.logs), "log_path": str(self.log_path), "error": self.error}

    def log(self, path: Path, status: str, reason: str, size=0):
        entry = {"time": now_iso(), "path": str(path), "status": status, "reason": reason, "bytes": size}
        with self.lock:
            self.logs.append(entry)
            if len(self.logs) > 160:
                self.logs.pop(0)
        if self._log_handle:
            self._log_handle.write(json.dumps(entry, ensure_ascii=False) + "\n")

    def delete_one(self, item: Item, record: Record):
        st = validate_record(self.scan, item, record)
        if record.directory:
            record.path.rmdir()
            return
        try:
            record.path.unlink()
        except PermissionError:
            if os.name != "nt" or not getattr(st, "st_file_attributes", 0) & 0x1:
                raise
            validate_record(self.scan, item, record)
            os.chmod(record.path, stat.S_IWRITE)
            try:
                self.scan.no_links(record.path)
                record.path.unlink()
            except OSError:
                if record.path.exists():
                    os.chmod(record.path, stat.S_IREAD)
                raise

    def prune(self, item: Item):
        if item.action == "tree":
            directories = sorted(item.directories, key=lambda r: len(r.path.parts), reverse=True)
        else:
            paths = set()
            for record in item.records:
                parent = record.path.parent
                while within(parent, item.anchor) and path_key(parent) != path_key(item.anchor):
                    paths.add(parent)
                    parent = parent.parent
            directories = []
            for path in sorted(paths, key=lambda p: len(p.parts), reverse=True):
                try:
                    directories.append(Record.make(path, path.lstat()))
                except OSError:
                    pass
        for record in directories:
            if self.cancel.is_set():
                return
            try:
                validate_record(self.scan, item, record, check_time=False)
                record.path.rmdir()
            except (OSError, InputError):
                pass

    def process_item(self, item: Item):
        with self.lock:
            self.current = str(item.path)
        if item.action == "recycle":
            if self.method != "delete":
                raise InputError("Recycle Bin can only be emptied permanently")
            info = recycle_info(self.scan.env.drive)
            if info["bytes"] != item.size or info["count"] != item.recycle_count:
                raise InputError("Recycle Bin contents changed after scan; skipped")
            empty_recycle_bin(self.scan.env.drive)
            with self.lock:
                self.processed += 1
                self.removed += 1
                self.removed_bytes += item.size
            self.log(item.path, "removed", "C: Recycle Bin emptied", item.size)
            self.scan.mark_attempted(item, "cleaned")
            return
        if item.action == "tree":
            for directory in item.directories:
                if self.cancel.is_set():
                    return
                validate_record(self.scan, item, directory)
            for record in item.records:
                if self.cancel.is_set():
                    return
                validate_record(self.scan, item, record)
        records = item.directories if item.action == "empty" else item.records
        errors = 0
        if self.method == "recycle" and item.action != "empty":
            for offset in range(0, len(records), 48):
                if self.cancel.is_set():
                    break
                valid: list[Record] = []
                for record in records[offset:offset + 48]:
                    try:
                        validate_record(self.scan, item, record)
                        valid.append(record)
                    except (OSError, InputError) as exc:
                        errors += 1
                        self.record_failure(record.path, exc)
                if not valid:
                    continue
                try:
                    absent = recycle_paths([r.path for r in valid])
                    for record in valid:
                        if path_key(record.path) in absent:
                            self.record_success(record, "Moved to Recycle Bin (disk space freed on empty)")
                        else:
                            errors += 1
                            self.record_failure(record.path, OSError("File still present; may be locked or cancelled"))
                except OSError as exc:
                    for record in valid:
                        errors += 1
                        self.record_failure(record.path, exc)
        else:
            for record in records:
                if self.cancel.is_set():
                    break
                with self.lock:
                    self.current = str(record.path)
                try:
                    self.delete_one(item, record)
                    self.record_success(record, "Empty directory removed" if record.directory else "Permanently deleted")
                except (OSError, InputError) as exc:
                    errors += 1
                    self.record_failure(record.path, exc)
        if item.action != "empty":
            self.prune(item)
        partial = self.cancel.is_set() or errors > 0
        if item.action == "tree" and item.path.exists():
            partial = True
            self.log(item.path, "partial", "Planned files processed; active or new items remain in directory")
        self.scan.mark_attempted(item, "partial" if partial else "cleaned")

    def record_success(self, record: Record, reason: str):
        with self.lock:
            self.processed += 1
            self.removed += 1
            self.removed_bytes += record.size
        self.log(record.path, "removed", reason, record.size)

    def record_failure(self, path: Path, exc: Exception, count=1):
        changed = isinstance(exc, (InputError, FileNotFoundError))
        with self.lock:
            self.processed += count
            if changed:
                self.changed += count
            else:
                self.failed += count
        self.log(path, "changed" if changed else "failed", str(exc))

    def run(self):
        try:
            with self.log_path.open("w", encoding="utf-8") as handle:
                self._log_handle = handle
                self.log(self.scan.env.drive, "begin", f"method={self.method}; scan={self.scan.id}; units={len(self.items)}")
                for item in self.items:
                    if self.cancel.is_set():
                        break
                    try:
                        current_processes = [] if self.scan.env.demo else tool_processes()
                        if any(term in name.casefold() for term in item.rule.requires_closed for name in current_processes):
                            raise InputError("Required tool is running; log database skipped")
                        self.process_item(item)
                    except (OSError, InputError) as exc:
                        count = len(item.records) if item.action not in {"empty", "recycle"} else 1
                        self.record_failure(item.path, exc, max(1, count))
                        self.scan.mark_attempted(item, "stale" if isinstance(exc, InputError) else "error")
                self.status = "cancelled" if self.cancel.is_set() else "completed"
                self.log(self.scan.env.drive, "end", f"removed={self.removed}; failed={self.failed}; changed={self.changed}")
        except Exception as exc:
            self.status = "error"
            self.error = f"{type(exc).__name__}: {exc}"
        finally:
            self._log_handle = None
            self.finished = now_iso()
            try:
                self.after_disk = self.scan.env.disk_usage()
            except OSError:
                pass
            self.current = "Cleanup complete"


@dataclass
class Plan:
    id: str
    scan_id: str
    items: tuple[Item, ...]
    method: str
    created: float = field(default_factory=time.monotonic)

    def public(self) -> dict:
        risks = Counter(item.risk for item in self.items)
        return {"id": self.id, "scan_id": self.scan_id, "method": self.method,
                "item_count": len(self.items), "file_count": sum(len(i.records) for i in self.items),
                "bytes": sum(item.size for item in self.items), "max_risk": max(risks, default=0),
                "risks": {str(k): {"name": RISK_NAMES[k], "count": n} for k, n in sorted(risks.items())},
                "categories": [{"id": key, "label": next(i.rule.label for i in self.items if i.rule.key == key),
                                "count": sum(i.rule.key == key for i in self.items),
                                "bytes": sum(i.size for i in self.items if i.rule.key == key)}
                               for key in dict.fromkeys(i.rule.key for i in self.items)],
                "sample": [item.public() for item in sorted(self.items, key=lambda i: -i.size)[:12]],
                "expires_seconds": 300}


class Controller:
    def __init__(self, env: Environment, runtime: Path):
        self.env, self.runtime = env, runtime
        self.lock = threading.RLock()
        self.jobs: dict[str, Scan | Cleanup] = {}
        self.plans: dict[str, Plan] = {}
        self.active: str | None = None
        self.last_scan: str | None = None

    def busy(self) -> bool:
        return bool(self.active and self.jobs[self.active].status == "running")

    def get_scan(self, scan_id: str) -> Scan:
        job = self.jobs.get(scan_id)
        if not isinstance(job, Scan):
            raise InputError("Scan not found or expired; please rescan")
        return job

    def start_scan(self, body: dict) -> Scan:
        with self.lock:
            if self.busy():
                raise InputError("A scan or cleanup job is already running")
            scan = Scan(self.env, Options.parse(body))
            self.plans.clear()
            self.jobs[scan.id] = scan
            self.last_scan = self.active = scan.id
            scans = [key for key, job in self.jobs.items() if isinstance(job, Scan)]
            for key in scans[:-2]:
                del self.jobs[key]
            cleanups = [key for key, job in self.jobs.items() if isinstance(job, Cleanup)]
            for key in cleanups[:-2]:
                del self.jobs[key]
            threading.Thread(target=scan.run, name="disk-scan", daemon=True).start()
            return scan

    def preview(self, body: dict) -> dict:
        with self.lock:
            if self.busy():
                raise InputError("Wait for the active job to finish")
            scan = self.get_scan(body.get("scan_id", ""))
            items = scan.select(body.get("selection", {}))
            if not items:
                raise InputError("No eligible items selected; select items or adjust retention days")
            method = body.get("method", "delete")
            if method not in {"delete", "recycle"}:
                raise InputError("Invalid cleanup method")
            if method == "recycle" and any(i.action == "recycle" for i in items):
                raise InputError("Emptying Recycle Bin requires Permanent Delete")
            if method == "recycle" and (os.name != "nt" or self.env.demo):
                raise InputError("Recycle Bin is disabled in demo or non-Windows mode")
            plan = Plan(secrets.token_urlsafe(24), scan.id, items, method)
            self.plans = {key: value for key, value in self.plans.items() if time.monotonic() - value.created < 300}
            self.plans[plan.id] = plan
            return plan.public()

    def start_cleanup(self, body: dict) -> Cleanup:
        with self.lock:
            if self.busy():
                raise InputError("A job is already running")
            if body.get("confirmed") is not True:
                raise InputError("Explicit confirmation is required before cleanup")
            plan = self.plans.get(body.get("plan_id", ""))
            if not plan or time.monotonic() - plan.created >= 300:
                raise InputError("Cleanup preview expired; generate a new preview")
            if any(i.risk >= 4 for i in plan.items) and body.get("ack_high_risk") is not True:
                raise InputError("High-risk data requires explicit acknowledgment")
            scan = self.get_scan(plan.scan_id)
            if any(not i.deletable or i.state != "ready" for i in plan.items):
                raise InputError("Items in preview changed; generate a new preview")
            cleanup = Cleanup(scan, plan.items, plan.method, self.runtime / "logs")
            del self.plans[plan.id]
            self.jobs[cleanup.id] = cleanup
            self.active = cleanup.id
            threading.Thread(target=cleanup.run, name="disk-cleanup", daemon=True).start()
            return cleanup

    def cancel_job(self, job_id: str):
        job = self.jobs.get(job_id)
        if job is None:
            raise InputError("Job not found")
        job.cancel.set()
        return {"ok": True, "message": "Cancellation requested; takes effect after current file operation"}
