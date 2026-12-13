from __future__ import annotations

import csv
import ctypes
import io
import os
import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

RISK_NAMES = ("No Risk", "Minimal", "Low", "Moderate", "High", "Critical", "Protected")
GROUP_NAMES = {
    "ai": "AI Tools", "dev": "Dev & Model Caches", "system": "Windows System",
    "apps": "App Caches", "personal": "Personal & Large", "protected": "Protected",
}


def absolute(path: Path | str) -> Path:
    return Path(os.path.abspath(os.path.expandvars(os.path.expanduser(str(path)))))


def path_key(path: Path | str) -> str:
    return os.path.normcase(os.path.normpath(str(absolute(path))))


def within(path: Path, root: Path) -> bool:
    try:
        return os.path.commonpath([path_key(path), path_key(root)]) == path_key(root)
    except (ValueError, OSError):
        return False


def is_reparse(stat: os.stat_result) -> bool:
    import stat as statmod
    return statmod.S_ISLNK(stat.st_mode) or bool(getattr(stat, "st_file_attributes", 0) & 0x400)


@dataclass(frozen=True)
class Environment:
    drive: Path
    home: Path
    local: Path
    roaming: Path
    windows: Path
    codex: Path
    claude: Path
    demo: bool = False

    @classmethod
    def detect(cls) -> "Environment":
        if os.name != "nt":
            raise RuntimeError("Live mode supports Windows only. Use --demo on other platforms.")
        home = absolute(os.environ.get("USERPROFILE", str(Path.home())))
        def envpath(name: str, fallback: Path) -> Path:
            # resolve normalizes Windows 8.3 TEMP aliases, but traversal still rejects reparse points.
            return absolute(os.environ.get(name, str(fallback)))
        return cls(
            absolute("C:/"), home,
            envpath("LOCALAPPDATA", home / "AppData/Local"),
            envpath("APPDATA", home / "AppData/Roaming"),
            envpath("WINDIR", Path("C:/Windows")),
            envpath("CODEX_HOME", home / ".codex"),
            envpath("CLAUDE_CONFIG_DIR", home / ".claude"),
        )

    @classmethod
    def fixture(cls, root: Path) -> "Environment":
        root = absolute(root)
        home = root / "Users/Demo"
        return cls(root, home, home / "AppData/Local", home / "AppData/Roaming",
                   root / "Windows", home / ".codex", home / ".claude", True)

    def disk_usage(self) -> dict:
        usage = shutil.disk_usage(self.drive)
        return {"drive": "Demo Sandbox" if self.demo else "C:", "total": usage.total,
                "used": usage.used, "free": usage.free, "percent": round(100 * usage.used / usage.total, 1)}


_PROCESS_CACHE: tuple[float, list[str]] = (0, [])


def tool_processes() -> list[str]:
    global _PROCESS_CACHE
    if os.name != "nt":
        return []
    now = time.monotonic()
    if now - _PROCESS_CACHE[0] < 15:
        return _PROCESS_CACHE[1]
    interesting = ("codex", "claude", "cursor", "code.exe", "chrome", "msedge", "ollama")
    try:
        result = subprocess.run(
            [str(Path(os.environ.get("WINDIR", "C:/Windows")) / "System32/tasklist.exe"), "/FO", "CSV", "/NH"],
            capture_output=True, text=True, errors="replace", timeout=8,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        names = sorted({row[0] for row in csv.reader(io.StringIO(result.stdout))
                        if row and any(term in row[0].casefold() for term in interesting)})
    except (OSError, subprocess.SubprocessError):
        names = []
    _PROCESS_CACHE = (now, names)
    return names


def is_admin() -> bool:
    if os.name != "nt":
        return False
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except OSError:
        return False


def recycle_info(drive: Path) -> dict:
    if os.name != "nt":
        return {"bytes": 0, "count": 0}
    class Info(ctypes.Structure):
        _fields_ = [("cbSize", ctypes.c_uint32), ("i64Size", ctypes.c_int64), ("i64NumItems", ctypes.c_int64)]
    info = Info()
    info.cbSize = ctypes.sizeof(info)
    function = ctypes.windll.shell32.SHQueryRecycleBinW
    function.argtypes = [ctypes.c_wchar_p, ctypes.POINTER(Info)]
    function.restype = ctypes.c_long
    result = function(str(drive), ctypes.byref(info))
    if result != 0:
        raise OSError(f"Failed to query Recycle Bin (HRESULT {result:#x})")
    return {"bytes": max(0, info.i64Size), "count": max(0, info.i64NumItems)}


def empty_recycle_bin(drive: Path) -> None:
    if os.name != "nt":
        raise OSError("Windows Recycle Bin is only supported on Windows")
    function = ctypes.windll.shell32.SHEmptyRecycleBinW
    function.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_uint32]
    function.restype = ctypes.c_long
    result = function(None, str(drive), 0x1 | 0x2 | 0x4)
    if result != 0:
        raise OSError(f"Failed to empty Recycle Bin (HRESULT {result:#x})")


def recycle_paths(paths: list[Path]) -> set[str]:
    """Never falls back to permanent deletion. Returns paths confirmed absent."""
    if os.name != "nt":
        raise OSError("Recycle Bin move is only supported on Windows")
    from ctypes import wintypes
    class Operation(ctypes.Structure):
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", ctypes.c_uint),
                    ("pFrom", ctypes.c_wchar_p), ("pTo", ctypes.c_wchar_p),
                    ("fFlags", ctypes.c_ushort), ("fAnyOperationsAborted", wintypes.BOOL),
                    ("hNameMappings", ctypes.c_void_p), ("lpszProgressTitle", ctypes.c_wchar_p)]
    # SHFileOperation's legacy API is not reliable for extended-length paths.
    if any(len(str(p)) >= 260 for p in paths):
        raise OSError("Recycle Bin API does not support paths >= 260 chars; use Permanent Delete or skip this file")
    buffer = ctypes.create_unicode_buffer("\0".join(str(p) for p in paths) + "\0\0")
    operation = Operation()
    operation.wFunc = 3  # FO_DELETE
    operation.pFrom = ctypes.cast(buffer, ctypes.c_wchar_p)
    operation.fFlags = 0x40 | 0x10 | 0x4 | 0x400  # ALLOWUNDO / NOCONFIRMATION / SILENT / NOERRORUI
    function = ctypes.windll.shell32.SHFileOperationW
    function.argtypes = [ctypes.POINTER(Operation)]
    function.restype = ctypes.c_int
    result = function(ctypes.byref(operation))
    absent = {path_key(p) for p in paths if not os.path.lexists(p)}
    if result != 0 and not absent:
        raise OSError(f"Failed to move to Recycle Bin (code {result:#x}); permanent delete was not used")
    return absent


def open_system_action(action: str) -> None:
    if os.name != "nt":
        raise OSError("System actions are only supported on Windows")
    if action == "storage":
        os.startfile("ms-settings:storagesense")
    elif action == "disk-cleanup":
        subprocess.Popen([str(Path(os.environ.get("WINDIR", "C:/Windows")) / "System32/cleanmgr.exe"), "/d", "C"])
    elif action == "recycle-bin":
        subprocess.Popen([str(Path(os.environ.get("WINDIR", "C:/Windows")) / "explorer.exe"), "shell:RecycleBinFolder"])
    else:
        raise ValueError("未知系统操作")
