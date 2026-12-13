from __future__ import annotations

import argparse
import json
import os
import sys
import time
import webbrowser
from pathlib import Path

from cleaner.engine import Controller, now_iso
from cleaner.server import LocalServer
from cleaner.system import Environment

ROOT = Path(__file__).resolve().parent


def make_demo(root: Path) -> Environment:
    """Only creates explicitly marked demo files inside this project's .runtime directory."""
    env = Environment.fixture(root)
    root.mkdir(parents=True, exist_ok=True)
    files = {
        ".codex/cache/responses.bin": 4 * 1024 * 1024,
        ".codex/tmp/old-tool-output.txt": 768 * 1024,
        ".codex/auth.json": 900,
        ".codex/config.toml": 500,
        ".codex/state_5.sqlite": 96 * 1024,
        ".codex/archived_sessions/old-chat.jsonl": 2 * 1024 * 1024,
        ".codex/sessions/2026/old-chat.jsonl": 3 * 1024 * 1024,
        ".codex/worktrees/old-project/main.py": 256 * 1024,
        ".codex/worktrees/old-project/node_modules/package/index.js": 5 * 1024 * 1024,
        ".codex/worktrees/old-project/.git": 120,
        ".claude/debug/old-debug.log": 2 * 1024 * 1024,
        ".claude/projects/demo-project/chat.jsonl": 4 * 1024 * 1024,
        ".claude/file-history/old-backup.py": 256 * 1024,
        ".claude/settings.json": 400,
        ".cache/codex-runtimes/codex-primary-runtime.previous-demo/runtime.bin": 8 * 1024 * 1024,
        "AppData/Local/npm-cache/_cacache/package.bin": 5 * 1024 * 1024,
        "AppData/Local/Temp/old-installer.tmp": 6 * 1024 * 1024,
        "Downloads/old-installer.exe": 7 * 1024 * 1024,
    }
    marker = root / "DEMO_DATA_ONLY.txt"
    if not marker.exists():
        payload = b"DEMO FILE - NOT REAL USER DATA\n" * 2200
        for name, size in files.items():
            path = env.home / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("wb") as handle:
                remaining = size
                while remaining:
                    chunk = payload[:min(len(payload), remaining)]
                    handle.write(chunk)
                    remaining -= len(chunk)
        (env.local / "Temp/empty-folder").mkdir(parents=True, exist_ok=True)
        (env.windows / "Temp").mkdir(parents=True, exist_ok=True)
        marker.write_text("This entire directory is synthetic demo data.\n", encoding="utf-8")
        old = time.time() - 120 * 86400
        for folder, dirs, names in os.walk(root, topdown=False):
            for name in names:
                os.utime(Path(folder) / name, (old, old))
            os.utime(folder, (old, old))
    return env


def main() -> int:
    parser = argparse.ArgumentParser(description="AI Space Cleaner — Local C: drive & AI cache analyzer")
    parser.add_argument("--port", type=int, default=8765, help="Loopback port on 127.0.0.1 (default: 8765)")
    parser.add_argument("--no-browser", action="store_true", help="Do not open browser automatically")
    parser.add_argument("--demo", action="store_true", help="Run against isolated demo sandbox files")
    parser.add_argument("--read-only", action="store_true", help="Scan and export only; disable deletion")
    parser.add_argument("--cli-scan", choices=["fast", "deep"], help="Run headless scan and print JSON summary to stdout")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Port must be between 0 and 65535")
    runtime = ROOT / ".runtime"
    runtime.mkdir(exist_ok=True)
    try:
        env = make_demo(runtime / "demo-data") if args.demo else Environment.detect()
        controller = Controller(env, runtime / ("demo" if args.demo else "real"))
        if args.cli_scan:
            job = controller.start_scan({"mode": args.cli_scan})
            while job.status == "running":
                time.sleep(0.1)
            print(json.dumps(job.summary(), indent=2))
            return 0
        server = None
        for port in ([0] if args.port == 0 else range(args.port, min(65536, args.port + 20))):
            try:
                server = LocalServer(("127.0.0.1", port), controller, ROOT / "web", args.read_only)
                break
            except OSError as exc:
                if getattr(exc, "winerror", None) not in (10048, None) or getattr(exc, "errno", None) not in (48, 98, 10048):
                    raise
        if server is None:
            raise OSError("20 consecutive local ports are in use; specify another port with --port")
        url = f"http://127.0.0.1:{server.server_address[1]}"
        state = {"url": url, "pid": os.getpid(), "demo": args.demo, "read_only": args.read_only, "started": now_iso()}
        (runtime / ("demo-server.json" if args.demo else "server.json")).write_text(json.dumps(state, indent=2), encoding="utf-8")
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except AttributeError:
            pass
        print(f"\nAI Space Cleaner 1.0\n{url}\nMode: {'Demo Sandbox' if args.demo else 'Live C: Drive'}{' / Read-Only' if args.read_only else ''}")
        print("Loopback access only. Press Ctrl+C or use Quit in the UI to stop.\n", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever(poll_interval=0.3)
        except KeyboardInterrupt:
            pass
        finally:
            # Cleanup is cooperative: finish/stop in the UI before closing the terminal.
            for job in controller.jobs.values():
                if job.status == "running":
                    job.cancel.set()
            server.server_close()
        return 0
    except (OSError, RuntimeError) as exc:
        print(f"Startup failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
