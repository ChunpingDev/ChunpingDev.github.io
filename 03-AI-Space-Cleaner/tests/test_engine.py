from __future__ import annotations

import os
import shutil
import stat
import tempfile
import time
import unittest
from dataclasses import replace
from pathlib import Path
from unittest.mock import patch

from cleaner.engine import Cleanup, Controller, InputError, Options, Record, Scan, validate_record
from cleaner.rules import Policy
from cleaner.system import Environment, is_reparse, path_key, within

ROOT = Path(__file__).resolve().parents[1]
TEST_ROOT = ROOT / ".runtime/tests"


class SandboxCase(unittest.TestCase):
    def setUp(self):
        TEST_ROOT.mkdir(parents=True, exist_ok=True)
        self.base = Path(tempfile.mkdtemp(prefix="case-", dir=TEST_ROOT)).resolve()
        self.assertTrue(within(self.base, TEST_ROOT.resolve()))
        self.drive = self.base / "drive"
        self.drive.mkdir()
        self.env = Environment.fixture(self.drive)
        self.env.home.mkdir(parents=True)
        self.logs = self.base / "logs"

    def tearDown(self):
        # Recursive removal is exclusively for an owned, verified test sandbox.
        self.assertTrue(within(self.base.resolve(), TEST_ROOT.resolve()))
        self.assertNotEqual(self.base.resolve(), TEST_ROOT.resolve())
        def on_error(function, path, exc_info):
            os.chmod(path, stat.S_IWRITE)
            function(path)
        shutil.rmtree(self.base, onerror=on_error)

    def write(self, relative: str, content=b"demo", old=True) -> Path:
        path = self.env.home / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        if old:
            before = time.time() - 120 * 86400
            os.utime(path, (before, before))
        return path

    def scan(self, **kwargs) -> Scan:
        defaults = {"cache_days": 0, "history_days": 0}
        defaults.update(kwargs)
        scan = Scan(self.env, Options.parse(defaults))
        scan.run()
        self.assertIn(scan.status, {"completed", "limited", "cancelled"}, scan.error)
        return scan

    def item_for(self, scan: Scan, path: Path):
        return scan.items[scan.path_ids[path_key(path)]]

    def clean(self, scan, categories=(), ids=(), exclude=()):
        items = scan.select({"categories": list(categories), "items": list(ids), "exclude_items": list(exclude)})
        cleanup = Cleanup(scan, items, "delete", self.logs)
        cleanup.run()
        self.assertEqual(cleanup.status, "completed", cleanup.error)
        return cleanup

    def symlink(self, target: Path, link: Path, directory=False):
        try:
            os.symlink(target, link, target_is_directory=directory)
        except OSError as exc:
            self.skipTest(f"Windows symlink privilege not available: {exc}")


class EngineTests(SandboxCase):
    def test_metadata_only_scan_preserves_files(self):
        path = self.write(".codex/cache/file.bin", b"original")
        with patch.object(Path, "read_bytes", side_effect=AssertionError("must not read user file content")), \
                patch.object(Path, "read_text", side_effect=AssertionError("must not read user file content")):
            scan = self.scan()
        self.assertEqual(path.read_bytes(), b"original")
        self.assertEqual(scan.categories["codex-cache"]["eligible_bytes"], 8)

    def test_routine_cache_cleanup_keeps_auth_settings_and_keys(self):
        cache = self.write(".codex/cache/response.bin")
        auth = self.write(".codex/auth.json", b"credential")
        config = self.write(".codex/config.toml")
        settings = self.write(".claude/settings.json")
        key = self.write(".ssh/id_rsa")
        scan = self.scan()
        self.clean(scan, ["codex-cache"])
        self.assertFalse(cache.exists())
        for path in (auth, config, settings, key):
            self.assertTrue(path.exists())
            self.assertEqual(self.item_for(scan, path).risk, 6)

    def test_forbidden_item_cannot_be_selected(self):
        auth = self.write(".codex/auth.json")
        scan = self.scan()
        with self.assertRaises(InputError):
            scan.select({"items": [self.item_for(scan, auth).id]})
        with self.assertRaises(InputError):
            scan.select({"categories": ["protected-ai"]})
        self.assertTrue(auth.exists())

    def test_recent_files_retained_and_zero_days_includes_them(self):
        path = self.write(".claude/debug/recent.log", old=False)
        older = self.scan(cache_days=7)
        self.assertFalse(self.item_for(older, path).deletable)
        zero = self.scan(cache_days=0)
        self.assertTrue(self.item_for(zero, path).deletable)

    def test_file_changed_after_scan_is_skipped(self):
        path = self.write(".codex/cache/changing.bin")
        scan = self.scan()
        path.write_bytes(b"changed after scan")
        cleanup = self.clean(scan, ["codex-cache"])
        self.assertEqual(path.read_bytes(), b"changed after scan")
        self.assertEqual(cleanup.changed, 1)
        self.assertEqual(cleanup.removed, 0)

    def test_new_file_is_not_swept_in(self):
        original = self.write(".codex/cache/nested/original.bin")
        scan = self.scan()
        new = self.write(".codex/cache/nested/new.bin", b"new")
        self.clean(scan, ["codex-cache"])
        self.assertFalse(original.exists())
        self.assertEqual(new.read_bytes(), b"new")
        self.assertTrue(new.parent.exists())

    def test_selection_exclusions_work(self):
        first = self.write(".claude/debug/first.log")
        second = self.write(".claude/debug/second.log")
        scan = self.scan()
        self.clean(scan, ["claude-cache"], exclude=[self.item_for(scan, second).id])
        self.assertFalse(first.exists())
        self.assertTrue(second.exists())

    def test_unknown_item_and_category_ids_rejected(self):
        scan = self.scan()
        for selection in ({"items": ["C:/Windows/System32"]}, {"categories": ["made-up"]}, {"exclude_items": ["made-up"]}):
            with self.assertRaises(InputError):
                scan.select(selection)

    def test_symlink_is_never_followed(self):
        outside = self.base / "outside"
        outside.mkdir()
        keep = outside / "keep.txt"
        keep.write_bytes(b"must stay")
        cache = self.env.codex / "cache"
        cache.mkdir(parents=True)
        self.symlink(outside, cache / "link", directory=True)
        scan = self.scan()
        self.assertGreater(scan.issue_counts["reparse"], 0)
        self.clean(scan, ["codex-cache"])
        self.assertEqual(keep.read_bytes(), b"must stay")

    def test_parent_replaced_with_link_after_scan_is_skipped(self):
        original = self.write(".codex/cache/sub/old.bin")
        scan = self.scan()
        outside = self.base / "outside"
        outside.mkdir()
        victim = outside / "old.bin"
        victim.write_bytes(b"keep")
        saved = self.env.codex / "cache/saved"
        self.assertTrue(within(saved, self.base))
        original.parent.rename(saved)
        self.symlink(outside, original.parent, directory=True)
        cleanup = self.clean(scan, ["codex-cache"])
        self.assertEqual(victim.read_bytes(), b"keep")
        self.assertGreater(cleanup.changed, 0)

    def test_lexical_anchor_escape_rejected(self):
        path = self.write(".codex/cache/file.bin")
        outside = self.write("keep.bin")
        scan = self.scan()
        item = self.item_for(scan, path)
        forged = Record.make(outside, outside.stat())
        with self.assertRaises(InputError):
            validate_record(scan, item, forged)
        self.assertTrue(outside.exists())

    def test_high_risk_worktree_can_be_deleted_without_project_parent(self):
        source = self.write(".codex/worktrees/tree-a/main.py", b"uncommitted source")
        self.write(".codex/worktrees/tree-a/.git", b"gitdir: fake demo")
        project = self.write("Projects/real/main.py", b"real project")
        scan = self.scan()
        tree = self.env.codex / "worktrees/tree-a"
        item = self.item_for(scan, tree)
        self.assertEqual(item.risk, 5)
        self.assertTrue(item.deletable)
        cleanup = self.clean(scan, ids=[item.id])
        self.assertFalse(source.exists())
        self.assertFalse(tree.exists())
        self.assertEqual(project.read_bytes(), b"real project")
        self.assertEqual(cleanup.removed, 2)

    def test_whole_tree_preflight_prevents_partial_on_changed_file(self):
        first = self.write(".codex/worktrees/a/first.py")
        second = self.write(".codex/worktrees/a/second.py")
        scan = self.scan()
        second.write_bytes(b"recent edit")
        self.clean(scan, ["codex-worktrees"])
        self.assertTrue(first.exists())
        self.assertEqual(second.read_bytes(), b"recent edit")

    def test_tree_with_new_file_skips_whole_unit(self):
        first = self.write(".codex/worktrees/a/first.py")
        scan = self.scan()
        new = self.write(".codex/worktrees/a/new.py")
        cleanup = self.clean(scan, ["codex-worktrees"])
        self.assertTrue(first.exists())
        self.assertTrue(new.exists())
        self.assertGreater(cleanup.changed, 0)

    def test_empty_temp_directory_can_be_removed_but_root_stays(self):
        empty = self.env.local / "Temp/empty"
        empty.mkdir(parents=True)
        scan = self.scan()
        self.clean(scan, ["empty-dirs"])
        self.assertFalse(empty.exists())
        self.assertTrue(empty.parent.exists())

    def test_deep_scan_finds_dependencies_preserving_source(self):
        dependency = self.write("Projects/demo/node_modules/package/lib.js")
        source = self.write("Projects/demo/main.py")
        scan = self.scan(mode="deep")
        tree = self.env.home / "Projects/demo/node_modules"
        self.assertEqual(self.item_for(scan, tree).risk, 4)
        self.clean(scan, ["project-deps"])
        self.assertFalse(dependency.exists())
        self.assertTrue(source.exists())

    def test_deep_scan_system_large_file_is_forbidden(self):
        path = self.env.windows / "WinSxS/demo-large.dll"
        path.parent.mkdir(parents=True)
        path.write_bytes(b"x" * (1024 * 1024 + 1))
        scan = self.scan(mode="deep", include_system=True, large_mb=1)
        item = self.item_for(scan, path)
        self.assertEqual(item.risk, 6)
        self.assertFalse(item.deletable)
        self.assertTrue(path.exists())

    def test_windows_temp_allowed_while_core_forbidden(self):
        temp = self.env.windows / "Temp/old.tmp"
        temp.parent.mkdir(parents=True)
        temp.write_bytes(b"cache")
        scan = self.scan()
        self.clean(scan, ["windows-temp"])
        self.assertFalse(temp.exists())
        self.assertIsNotNone(Policy(self.env).reason(self.env.windows / "System32/kernel32.dll"))

    def test_claude_memory_is_not_chat_trash(self):
        memory = self.write(".claude/projects/demo/memory/important.jsonl")
        chat = self.write(".claude/projects/demo/chat.jsonl")
        scan = self.scan()
        self.assertFalse(self.item_for(scan, memory).deletable)
        self.clean(scan, ["claude-history"])
        self.assertTrue(memory.exists())
        self.assertFalse(chat.exists())

    def test_custom_folder_available_at_very_high_risk(self):
        file = self.write("OddAIData/output.bin")
        scan = self.scan(custom_paths=[str(file.parent)])
        item = self.item_for(scan, file)
        self.assertEqual(item.risk, 5)
        self.clean(scan, ids=[item.id])
        self.assertFalse(file.exists())

    def test_custom_folder_outside_drive_and_drive_root_rejected(self):
        for root in (self.base, self.env.drive):
            with self.assertRaises(InputError):
                Scan(self.env, Options.parse({"custom_paths": [str(root)]}))

    def test_scan_limit_marks_partial_result(self):
        for i in range(140):
            self.write(f".codex/cache/{i}.bin")
        scan = self.scan(max_files=100)
        self.assertEqual(scan.status, "limited")
        self.assertEqual(scan.file_count, 100)
        self.assertTrue(scan.truncated)
        self.assertLessEqual(len(scan.items), 100)

    def test_cancel_scan_retains_data(self):
        path = self.write(".codex/cache/a.bin")
        scan = Scan(self.env, Options(cache_days=0))
        scan.cancel.set()
        scan.run()
        self.assertEqual(scan.status, "cancelled")
        self.assertTrue(path.exists())

    def test_log_database_blocked_when_codex_running(self):
        path = self.write(".codex/logs_1.sqlite")
        scan = Scan(self.env, Options(cache_days=0))
        scan.processes = ["Codex.exe"]
        scan.run()
        item = self.item_for(scan, path)
        self.assertEqual(item.risk, 3)
        self.assertFalse(item.deletable)
        self.assertIn("Quit", item.block_reason)

    def test_file_size_accounting_and_log(self):
        self.write(".claude/debug/a.log", b"a" * 13)
        self.write(".claude/debug/b.log", b"b" * 17)
        scan = self.scan()
        cleanup = self.clean(scan, ["claude-cache"])
        self.assertEqual(cleanup.removed_bytes, 30)
        self.assertEqual(cleanup.removed, 2)
        self.assertTrue(cleanup.log_path.exists())
        self.assertIn('"status": "removed"', cleanup.log_path.read_text(encoding="utf-8"))
        self.assertEqual(scan.categories["claude-cache"]["eligible_bytes"], 0)

    def test_options_type_validation(self):
        for body in ({"cache_days": -1}, {"cache_days": True}, {"mode": "unknown"},
                     {"include_system": "yes"}, {"custom_paths": "C:/bad"}, {"max_files": 99}):
            with self.assertRaises(InputError):
                Options.parse(body)

    def test_controller_requires_confirmation_and_high_risk_ack(self):
        path = self.write(".codex/sessions/old.jsonl")
        scan = self.scan()
        controller = Controller(self.env, self.base / "runtime")
        controller.jobs[scan.id] = scan
        plan = controller.preview({"scan_id": scan.id, "selection": {"categories": ["codex-sessions"]}})
        with self.assertRaises(InputError):
            controller.start_cleanup({"plan_id": plan["id"], "confirmed": False})
        with self.assertRaises(InputError):
            controller.start_cleanup({"plan_id": plan["id"], "confirmed": True})
        cleanup = controller.start_cleanup({"plan_id": plan["id"], "confirmed": True, "ack_high_risk": True})
        deadline = time.monotonic() + 5
        while cleanup.status == "running" and time.monotonic() < deadline:
            time.sleep(.01)
        self.assertEqual(cleanup.status, "completed", cleanup.error)
        self.assertFalse(path.exists())
        with self.assertRaises(InputError):
            controller.start_cleanup({"plan_id": plan["id"], "confirmed": True, "ack_high_risk": True})

    def test_expired_preview_rejected(self):
        self.write(".codex/cache/a.bin")
        scan = self.scan()
        controller = Controller(self.env, self.base / "runtime")
        controller.jobs[scan.id] = scan
        plan = controller.preview({"scan_id": scan.id, "selection": {"categories": ["codex-cache"]}})
        controller.plans[plan["id"]].created -= 301
        with self.assertRaises(InputError):
            controller.start_cleanup({"plan_id": plan["id"], "confirmed": True})


if __name__ == "__main__":
    unittest.main()
