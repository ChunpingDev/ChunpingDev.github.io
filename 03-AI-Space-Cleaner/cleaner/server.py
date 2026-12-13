from __future__ import annotations

import csv
import io
import json
import os
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from . import __version__
from .engine import Controller, InputError, now_iso
from .rules import build_rules
from .system import GROUP_NAMES, RISK_NAMES, is_admin, open_system_action, tool_processes


class LocalServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, address, controller: Controller, web_root: Path, read_only=False):
        super().__init__(address, Handler)
        self.controller, self.web_root, self.read_only = controller, web_root, read_only
        self.token = secrets.token_urlsafe(36)
        port = self.server_address[1]
        self.allowed_hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
        self.origins = {"http://" + host for host in self.allowed_hosts}


class Handler(BaseHTTPRequestHandler):
    server: LocalServer
    server_version = "CDiskCleaner/1.0"
    protocol_version = "HTTP/1.0"

    def log_message(self, format, *args):
        # Never log tokens or full POST bodies.
        if args and str(args[1] if len(args) > 1 else "").startswith("5"):
            super().log_message(format, *args)

    def headers_secure(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")

    def send_bytes(self, data: bytes, content_type: str, status=200, filename=None):
        self.send_response(status)
        self.headers_secure()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def send_json(self, value, status=200):
        self.send_bytes(json.dumps(value, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8", status)

    def authorize(self, api=False):
        if self.headers.get("Host", "").casefold() not in self.server.allowed_hosts:
            self.send_json({"error": "Loopback access only"}, 403)
            return False
        origin = self.headers.get("Origin")
        if origin and origin not in self.server.origins:
            self.send_json({"error": "Cross-origin request rejected"}, 403)
            return False
        if self.headers.get("Sec-Fetch-Site") == "cross-site":
            self.send_json({"error": "Cross-site request rejected"}, 403)
            return False
        if api and not secrets.compare_digest(self.headers.get("X-Cleaner-Token", ""), self.server.token):
            self.send_json({"error": "Invalid session token; reload the page"}, 403)
            return False
        return True

    def read_body(self) -> dict:
        if self.headers.get("Content-Type", "").split(";")[0].strip().casefold() != "application/json":
            raise InputError("Request Content-Type must be application/json")
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise InputError("Invalid Content-Length")
        if not 0 < length <= 2 * 1024 * 1024:
            raise InputError("Request body empty or exceeds 2 MB")
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            raise InputError("Malformed JSON body")
        if not isinstance(body, dict):
            raise InputError("Request body must be a JSON object")
        return body

    def info(self):
        controller = self.server.controller
        env = controller.env
        job = controller.jobs.get(controller.active or "")
        return {"version": __version__, "demo": env.demo, "read_only": self.server.read_only,
                "disk": env.disk_usage(), "admin": is_admin(), "pid": os.getpid(),
                "paths": {"codex": str(env.codex), "claude": str(env.claude), "home": str(env.home)},
                "processes": [] if env.demo else tool_processes(), "groups": GROUP_NAMES,
                "risks": [{"level": i, "name": label} for i, label in enumerate(RISK_NAMES)],
                "rules": [rule.public() for rule in build_rules(env)],
                "active_job": None if not job or job.status != "running" else {"id": job.id, "type": "scan" if hasattr(job, "categories") else "cleanup"},
                "last_scan": controller.last_scan,
                "log_dir": str(controller.runtime / "logs")}

    def do_GET(self):
        parsed = urlsplit(self.path)
        api = parsed.path.startswith("/api/")
        if not self.authorize(api):
            return
        query = parse_qs(parsed.query)
        def value(key, default=""):
            return query.get(key, [default])[0]
        try:
            if parsed.path == "/bootstrap.js":
                boot = {"token": self.server.token, "version": __version__}
                self.send_bytes(("window.CLEANER_BOOT=" + json.dumps(boot) + ";\n").encode(), "text/javascript; charset=utf-8")
            elif parsed.path in {"/", "/index.html", "/app.js", "/style.css"}:
                names = {"/": "index.html", "/index.html": "index.html", "/app.js": "app.js", "/style.css": "style.css"}
                types = {"index.html": "text/html", "app.js": "text/javascript", "style.css": "text/css"}
                name = names[parsed.path]
                self.send_bytes((self.server.web_root / name).read_bytes(), types[name] + "; charset=utf-8")
            elif parsed.path == "/favicon.ico":
                self.send_bytes(b"", "image/x-icon", 204)
            elif parsed.path == "/api/info":
                self.send_json(self.info())
            elif parsed.path == "/api/job":
                job = self.server.controller.jobs.get(value("id"))
                if not job:
                    raise InputError("Job not found; start a new scan")
                self.send_json(job.summary())
            elif parsed.path == "/api/items":
                scan = self.server.controller.get_scan(value("scan_id"))
                try:
                    risk = int(value("risk")) if value("risk") else None
                    page, page_size = int(value("page", "1")), int(value("page_size", "80"))
                except ValueError:
                    raise InputError("Invalid filter or pagination parameters")
                self.send_json(scan.query_items(value("category"), risk, value("search")[:500], page, page_size, value("group"), value("sort", "size_desc")))
            elif parsed.path == "/api/detail":
                scan = self.server.controller.get_scan(value("scan_id"))
                item = scan.items.get(value("id"))
                if not item:
                    raise InputError("Item not found")
                self.send_json({"item": item.public(), "roots": [str(p) for p in item.rule.roots],
                                "explanation": item.rule.reason,
                                "children": [{"path": str(r.path), "size": r.size} for r in item.records[:120]],
                                "total_children": len(item.records)})
            elif parsed.path == "/api/report":
                scan = self.server.controller.get_scan(value("scan_id"))
                with scan.lock:
                    items = [item.public() for item in scan.items.values()]
                if value("format") == "csv":
                    output = io.StringIO(newline="")
                    writer = csv.writer(output)
                    writer.writerow(["Category", "Risk", "Logical Size (Bytes)", "Files", "Deletable", "State", "Full Path", "Note"])
                    # Neutralize spreadsheet formula prefixes in any path/description text.
                    def safe(text):
                        text = str(text)
                        return "'" + text if text.startswith(("=", "+", "-", "@", "\t", "\r")) else text
                    for i in sorted(items, key=lambda i: -i["size"]):
                        writer.writerow([safe(i["label"]), i["risk_name"], i["size"], i["file_count"],
                                         i["deletable"], i["state"], safe(i["path"]), safe(i["reason"])])
                    self.send_bytes(output.getvalue().encode("utf-8-sig"), "text/csv; charset=utf-8", filename="ai-space-scan.csv")
                else:
                    report = {"exported": now_iso(), "summary": scan.summary(), "items": items,
                              "note": "Logical file sizes do not equal physical freed disk space; cleanup logs are stored as JSONL."}
                    self.send_bytes(json.dumps(report, ensure_ascii=False, indent=2).encode("utf-8"),
                                    "application/json; charset=utf-8", filename="ai-space-scan.json")
            else:
                self.send_json({"error": "Not found"}, 404)
        except InputError as exc:
            self.send_json({"error": str(exc)}, 400)
        except Exception as exc:
            self.send_json({"error": f"{type(exc).__name__}: {exc}"}, 500)

    def do_POST(self):
        if not self.authorize(api=True):
            return
        try:
            body = self.read_body()
            controller = self.server.controller
            path = urlsplit(self.path).path
            if path == "/api/scan":
                self.send_json(controller.start_scan(body).summary(), 202)
            elif path == "/api/cancel":
                self.send_json(controller.cancel_job(body.get("job_id", "")))
            elif path == "/api/preview":
                if self.server.read_only:
                    raise InputError("Server is running in --read-only mode; scanning is enabled, cleanup is disabled")
                self.send_json(controller.preview(body))
            elif path == "/api/cleanup":
                if self.server.read_only:
                    raise InputError("Deletion is disabled in read-only mode")
                self.send_json(controller.start_cleanup(body).summary(), 202)
            elif path == "/api/system-action":
                if controller.env.demo:
                    raise InputError("System actions are disabled in demo mode")
                open_system_action(body.get("action", ""))
                self.send_json({"ok": True})
            elif path == "/api/reveal":
                if controller.env.demo:
                    raise InputError("File explorer reveal is disabled in demo mode")
                scan = controller.get_scan(body.get("scan_id", ""))
                item = scan.items.get(body.get("item_id", ""))
                if item is None:
                    raise InputError("Item not found")
                scan.no_links(item.path)
                folder = item.path if item.path.is_dir() else item.path.parent
                if not folder.is_dir():
                    raise InputError("Directory does not exist")
                os.startfile(str(folder), "explore")
                self.send_json({"ok": True})
            elif path == "/api/shutdown":
                if controller.busy():
                    raise InputError("Stop active scan/cleanup before shutting down")
                self.send_json({"ok": True})
                threading.Thread(target=self.server.shutdown, daemon=True).start()
            else:
                self.send_json({"error": "Endpoint not found"}, 404)
        except (InputError, ValueError) as exc:
            self.send_json({"error": str(exc)}, 400)
        except Exception as exc:
            self.send_json({"error": f"{type(exc).__name__}: {exc}"}, 500)
