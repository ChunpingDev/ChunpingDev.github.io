# AI Space Cleaner

Zero-dependency Windows C: drive analyzer and cache cleaner built with **Python 3.10+ standard library** and **vanilla HTML / CSS / JavaScript**. No `pip install`, Node.js, or internet access required.

## Quick Start

```powershell
# Launch full local UI (binds 127.0.0.1 only)
python app.py

# Launch isolated sandbox demo (never touches real C: drive)
python app.py --demo

# Headless CLI scan (outputs JSON summary)
python app.py --demo --cli-scan fast

# Read-only audit mode
python app.py --read-only
```

Or double-click `Launch-Cleaner.cmd` / `Launch-Demo.cmd`.

## Key Engineering Features

- **7-Tier Risk Isolation**: Separates disposable caches (`Minimal`) from chat transcripts (`High`), source worktrees (`Critical`), and credentials/OS core paths (`Protected` — blocked at both UI and backend policy layers).
- **Security & Boundary Guarantees**: Loopback-only HTTP server with per-session CSRF token (`X-Cleaner-Token`), strict `Content-Security-Policy`, reparse/junction/symlink rejection, and pre-delete stat verification so files modified after scan are skipped.
- **Auditability**: Every deletion writes a per-item JSONL audit log under `.runtime/real/logs/`. Supports CSV and JSON scan exports.
- **Cache Relocation**: Generates PowerShell environment scripts (`NPM_CONFIG_CACHE`, `PIP_CACHE_DIR`, `UV_CACHE_DIR`, `HF_HOME`) to redirect future caches off C:.

## Tests

```powershell
python -m unittest discover -s tests -v
```
