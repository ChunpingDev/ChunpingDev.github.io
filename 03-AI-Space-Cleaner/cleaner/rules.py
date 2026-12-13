from __future__ import annotations

import fnmatch
import os
from dataclasses import dataclass
from pathlib import Path

from .system import Environment, absolute, path_key, within


@dataclass(frozen=True)
class Rule:
    key: str
    label: str
    group: str
    risk: int
    reason: str
    roots: tuple[Path, ...]
    age: str = "cache"  # cache / history / none
    mode: str = "files"  # files / trees / recycle
    patterns: tuple[str, ...] = ("*",)
    recursive: bool = True
    requires_closed: tuple[str, ...] = ()
    project_tree: bool = False

    def matches(self, name: str) -> bool:
        return any(fnmatch.fnmatchcase(name.casefold(), pattern.casefold()) for pattern in self.patterns)

    def public(self) -> dict:
        return {"id": self.key, "label": self.label, "group": self.group, "risk": self.risk,
                "reason": self.reason, "roots": [str(p) for p in self.roots],
                "age": self.age, "mode": self.mode, "requires_closed": list(self.requires_closed)}


def build_rules(env: Environment) -> list[Rule]:
    h, c, a, l, r, w = env.home, env.codex, env.claude, env.local, env.roaming, env.windows
    rules: list[Rule] = []
    def add(key, label, group, risk, reason, roots, **kwargs):
        rules.append(Rule(key, label, group, risk, reason,
                          tuple(absolute(p) for p in roots), **kwargs))

    # Protected rules are visited first. Only metadata is read, never credentials/content.
    add("protected-ai", "AI Credentials, Config & Active Databases", "protected", 6,
        "Account tokens, settings, indexes, state, and memory databases are never caches; deleting them can break active tools.",
        [c, a, h / ".claude.json"], age="none", recursive=False,
        patterns=("auth*", "config.toml", "settings*.json", ".credentials*", ".claude.json",
                  ".codex-global-state.json", "session_index.jsonl", "state_*.sqlite*",
                  "queue_*.sqlite*", "memories_*.sqlite*", "thread_history_*.sqlite*"))
    add("protected-custom", "SSH Keys, Custom Skills & Long-Term Memory", "protected", 6,
        "Private keys, rules, skills, and project memories are personal data and are permanently blocked from deletion.",
        [h / ".ssh", h / ".aws", h / ".azure", h / ".gnupg", h / ".kube",
         c / ".sandbox-secrets", c / "skills", c / "rules", c / "memories",
         a / "skills", a / "agents", a / "commands", a / "rules"], age="none")
    add("codex-cache", "Codex Cache & Temp Files", "ai", 1,
        "Regenerated automatically. In-use files held by active tasks are skipped.",
        [c / "cache", c / "tmp", c / ".tmp"])
    add("codex-loose-cache", "Codex Model Manifests & Temp Artifacts", "ai", 1,
        "Model manifests re-fetch on launch; matches cached manifests and .tmp files only.",
        [c], patterns=("models_cache.json", "*.tmp", "*.tmp-*"), recursive=False)
    add("codex-logs", "Codex Text Logs & Diagnostics", "ai", 1,
        "Removes local diagnostic logs without affecting project source code.", [c / "log", c / "logs"])
    add("codex-logdb", "Codex Log Database (Close Codex First)", "ai", 3,
        "Log database only; close Codex before cleaning to avoid WAL mismatch. Active state DBs are excluded.",
        [c], patterns=("logs_*.sqlite", "logs_*.sqlite-wal", "logs_*.sqlite-shm"),
        recursive=False, requires_closed=("codex",))
    add("codex-plugins", "Codex Downloaded Plugin Cache", "ai", 3,
        "Plugins re-download on next use; local edits inside cached plugin folders will be lost.",
        [c / "plugins/cache", c / "plugins/marketplaces"])
    runtime = h / ".cache/codex-runtimes"
    add("codex-runtime-old", "Codex Previous Runtimes & Partial Installs", "ai", 3,
        "Old runtime versions and incomplete installs; removes rollback copies. Handled as whole directories.",
        [runtime], mode="trees", patterns=("*.previous-*", "codex-runtime-install-*"))
    add("codex-runtime-current", "Codex Active Runtime", "ai", 5,
        "May temporarily disable bundled Python, Node, or browser runtimes until re-downloaded.",
        [runtime], mode="trees", patterns=("codex-primary-runtime",), age="history")
    add("codex-archive", "Codex Archived Sessions", "ai", 4,
        "Archived does not mean disposable; deleted local chats cannot be recovered.",
        [c / "archived_sessions"], age="history")
    add("codex-sessions", "Codex Chat History & Session Logs", "ai", 4,
        "Permanently removes selected local conversations; project source files are untouched.",
        [c / "sessions", c / "history.jsonl", c / "transcription-history.jsonl"], age="history")
    add("codex-artifacts", "Codex Generated Images, Visuals & Dictation", "ai", 4,
        "May contain finished outputs rather than disposable cache; inspect paths before selecting.",
        [c / "generated_images", c / "visualizations", c / "dictation-history"], age="history")
    add("codex-worktrees", "Codex Worktrees (Source & Uncommitted Edits)", "ai", 5,
        "Deletes entire worktree directories including source code, dependencies, and uncommitted changes.",
        [c / "worktrees"], mode="trees", age="history", project_tree=True)
    add("codex-sandbox", "Codex Sandbox & REPL Leftovers", "ai", 3,
        "Heuristic sandbox/REPL directories; safe to clear when idle, rebuilt on next launch.",
        [c / ".sandbox", c / "computer-use-turn-ended", c / "node_repl", c / "rollout-migrations"])
    add("claude-cache", "Claude Code Cache, Debug & Telemetry", "ai", 1,
        "Logs and debug caches regenerate automatically.",
        [a / "cache", a / "debug", a / "logs", a / "telemetry", h / ".cache/claude"])
    add("claude-shell", "Claude Shell Snapshots & Session Env", "ai", 3,
        "Old sessions may lose their saved shell state; clean after closing active tasks.",
        [a / "shell-snapshots", a / "session-env", a / "sessions"], age="history")
    add("claude-history", "Claude Code Project Transcripts", "ai", 4,
        "Targets JSONL chat transcripts under projects/ while preserving memory directories.",
        [a / "projects", a / "history.jsonl"], patterns=("*.jsonl",), age="history")
    add("claude-backups", "Claude File History & Undo Backups", "ai", 4,
        "Removes snapshot backups used for reverting edits; original project files remain.",
        [a / "file-history", a / "backups"], age="history")
    add("claude-plugins", "Claude Code Plugin Cache", "ai", 3,
        "Plugins and marketplace indexes will re-download on next run.",
        [a / "plugins/cache", a / "plugins/marketplaces"])

    npm = absolute(os.environ.get("NPM_CONFIG_CACHE", str(l / "npm-cache")))
    add("npm-cache", "npm Download Cache & Logs", "dev", 1,
        "Installed project packages are untouched; future installs will re-fetch.",
        [npm / "_cacache", npm / "_logs", h / ".npm/_cacache", h / ".npm/_logs"])
    add("npm-npx", "npx Temporary Packages", "dev", 2,
        "Next npx invocation will re-download required packages.",
        [npm / "_npx", h / ".npm/_npx"])
    add("python-cache", "pip / uv / Poetry Download Cache", "dev", 1,
        "Preserves Python and virtualenvs; future installs re-download wheels.",
        [absolute(os.environ.get("PIP_CACHE_DIR", str(l / "pip/Cache"))),
         absolute(os.environ.get("UV_CACHE_DIR", str(l / "uv/cache"))),
         l / "pypoetry/Cache", h / ".cache/pip", h / ".cache/uv"])
    add("other-package-cache", "Yarn / pnpm / NuGet / Go Cache", "dev", 2,
        "Package manager caches; project source and lockfiles are untouched.",
        [l / "Yarn/Cache", l / "pnpm-cache", l / "pnpm/store", l / "NuGet/Cache",
         l / "go-build", h / ".cache/go-build"])
    hf = absolute(os.environ.get("HF_HOME", str(h / ".cache/huggingface")))
    add("model-cache", "Hugging Face / PyTorch Model Cache", "dev", 3,
        "Large model weights; deleting requires re-downloading for offline inference.",
        [hf / "hub", hf / "xet", h / ".cache/torch/hub", h / ".cache/torch/checkpoints"])
    add("ollama-models", "Ollama Local Models", "dev", 3,
        "Removes downloaded LLM weights; requires `ollama pull` to restore.",
        [absolute(os.environ.get("OLLAMA_MODELS", str(h / ".ollama/models")))], age="history")

    add("user-temp", "User Temp Files", "system", 1,
        "Safe to clear; recent files are retained by default to protect active installers.",
        [l / "Temp"])
    add("windows-temp", "Windows Temp Files", "system", 2,
        "Some items require admin rights; locked or restricted files are skipped.", [w / "Temp"])
    add("windows-update", "Windows Update Download Cache", "system", 3,
        "Cached update payloads; avoid cleaning while Windows Update is actively installing.",
        [w / "SoftwareDistribution/Download"])
    add("windows-logs", "Windows Diagnostic Logs & Crash Dumps", "system", 2,
        "Historical crash dumps and CBS/DISM/WER logs; core OS files are excluded.",
        [w / "Logs/CBS", w / "Logs/DISM", w / "Minidump", w / "MEMORY.DMP",
         l / "Microsoft/Windows/WER", env.drive / "ProgramData/Microsoft/Windows/WER"])
    add("shader-cache", "DirectX / GPU Shader Cache", "system", 2,
        "Rebuilds automatically; games or 3D apps may stutter briefly on first launch.",
        [l / "D3DSCache", l / "NVIDIA/DXCache", l / "NVIDIA/GLCache", l / "AMD/DxCache", l / "AMD/GLCache"])
    add("thumbnail-cache", "Windows Thumbnail Cache", "system", 1,
        "Rebuilds automatically; files locked by Explorer are skipped.",
        [l / "Microsoft/Windows/Explorer"], recursive=False,
        patterns=("thumbcache_*.db", "iconcache_*.db"))
    add("prefetch", "Windows Prefetch Cache", "system", 3,
        "Usually small; clearing may slightly slow initial app launches.", [w / "Prefetch"])
    add("recycle-bin", "C: Drive Recycle Bin (Permanent Empty)", "system", 4,
        "Permanently empties the C: Recycle Bin; retention days do not apply.",
        [env.drive], age="none", mode="recycle")
    add("empty-dirs", "Empty Folders in Scanned Temp Paths", "system", 0,
        "Empty directories inside recognized temp locations; root temp folders remain.", [], age="cache")

    cache_names = ("Cache", "Code Cache", "GPUCache", "DawnCache", "DawnGraphiteCache", "DawnWebGPUCache")
    electron_roots = [r / "Codex", l / "Codex", r / "Claude", r / "claude-code", r / "Cursor", r / "Code"]
    packages = l / "Packages"
    if packages.is_dir():
        try:
            for package in packages.iterdir():
                if "codex" in package.name.casefold() or "claude" in package.name.casefold():
                    electron_roots.extend([package / "LocalCache/Roaming/Codex", package / "LocalCache/Local/Codex",
                                           package / "LocalCache/Roaming/Claude", package / "LocalState"])
        except OSError:
            pass
    add("ai-app-cache", "Codex / Claude / VS Code / Cursor UI Cache", "apps", 2,
        "Clears Electron GPU/code caches only; logins, cookies, and settings are preserved.",
        [root / name for root in electron_roots for name in cache_names])
    browser_roots = [l / "Google/Chrome/User Data", l / "Microsoft/Edge/User Data", c / "browser"]
    profiles: list[Path] = []
    for root in browser_roots:
        if root.is_dir():
            profiles.append(root)
            try:
                profiles.extend(p for p in root.iterdir() if p.name == "Default" or p.name.startswith("Profile "))
            except OSError:
                pass
    add("browser-cache", "Chrome / Edge / Codex Browser Cache", "apps", 2,
        "Web assets re-fetch automatically; history, passwords, and cookies are preserved.",
        [p / name for p in profiles for name in cache_names])
    add("downloads", "Downloads Folder (User Review Required)", "personal", 4,
        "Contains installers and personal downloads; inspect before selecting.",
        [h / "Downloads"], age="history")
    add("large-files", "Other Large Files on C: (Deep Scan)", "personal", 5,
        "Flagged by size only; may include source archives, media, models, or VMs.",
        [], age="history")
    add("project-deps", "Project node_modules / Virtualenvs (Deep Scan)", "dev", 4,
        "Deletes entire dependency trees; reinstall via lockfile. Project source is untouched.",
        [], mode="trees", age="history", project_tree=True)
    add("build-cache", "Build & Test Caches (Deep Scan)", "dev", 1,
        "Targets __pycache__, .pytest_cache, .mypy_cache, .ruff_cache, and similar build artifacts.",
        [], mode="trees")
    add("custom-data", "Custom Scanned Directories", "personal", 5,
        "User-specified paths; inspect items carefully before deletion.",
        [], age="history")
    add("protected-system", "System, Installer & Protected Files", "protected", 6,
        "Core Windows directories, installers, pagefiles, credentials, and active DBs are blocked.",
        [], age="none")
    return rules


class Policy:
    """A rule's age/risk is separate from immutable path boundaries."""
    def __init__(self, env: Environment):
        self.env = env
        self.secret_roots = tuple(env.home / name for name in (".ssh", ".aws", ".azure", ".gnupg", ".kube")) + (
            env.codex / ".sandbox-secrets", env.codex / "skills", env.codex / "rules", env.codex / "memories",
            env.claude / "skills", env.claude / "agents", env.claude / "commands", env.claude / "rules",
        )
        self.windows_allowed = tuple(env.windows / name for name in (
            "Temp", "SoftwareDistribution/Download", "Logs/CBS", "Logs/DISM", "Minidump", "MEMORY.DMP", "Prefetch"))
        self.core_patterns = ("auth*", "config.toml", "settings*.json", ".credentials*",
                              ".codex-global-state.json", "session_index.jsonl", "state_*.sqlite*",
                              "queue_*.sqlite*", "memories_*.sqlite*", "thread_history_*.sqlite*")

    def reason(self, path: Path, rule: Rule | None = None) -> str | None:
        env = self.env
        path = absolute(path)
        if not within(path, env.drive) or path_key(path) == path_key(env.drive):
            return "Outside allowed C: drive boundary or drive root"
        if any(within(path, root) for root in self.secret_roots):
            return "Credentials, custom skills, or long-term memory"
        if path_key(path) == path_key(env.home / ".claude.json"):
            return "Claude authentication and global state config"
        for home in (env.codex, env.claude):
            if path_key(path.parent) == path_key(home) and any(fnmatch.fnmatchcase(path.name.casefold(), p) for p in self.core_patterns):
                return "AI authentication, config, or active database"
        if within(path, env.claude / "projects") and "memory" in [part.casefold() for part in path.parts]:
            return "Claude project long-term memory"
        if within(path, env.windows) and not any(within(path, p) for p in self.windows_allowed):
            return "Core Windows directory; use Windows Disk Cleanup"
        forbidden_roots = ("Program Files", "Program Files (x86)", "System Volume Information", "Recovery", "$Recycle.Bin", "Windows.old")
        if any(within(path, env.drive / part) for part in forbidden_roots):
            return "System/installed program directory or OS-managed Recycle Bin"
        if within(path, env.drive / "ProgramData") and not within(path, env.drive / "ProgramData/Microsoft/Windows/WER"):
            return "Shared program data; protected from auto-deletion"
        if path.parent == env.drive and path.name.casefold() in {"pagefile.sys", "swapfile.sys", "hiberfil.sys", "bootmgr", "bootnxt"}:
            return "Virtual memory, hibernation, or boot file"
        if rule is None or not rule.project_tree:
            lower_parts = {part.casefold() for part in path.parts}
            if ".git" in lower_parts:
                return "Git repository metadata"
            if path.name.casefold() in {".env", ".credentials.json", "credentials.json", "id_rsa", "id_ed25519"}:
                return "Credentials or private key"
            if path.suffix.casefold() in {".pem", ".key", ".pfx", ".p12"}:
                return "Potential key or certificate file"
        if rule is not None and rule.risk == 6:
            return rule.reason
        return None
