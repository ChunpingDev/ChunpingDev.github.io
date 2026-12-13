from __future__ import annotations

import http.client
import json
import threading
import time

from cleaner.engine import Controller
from cleaner.server import LocalServer
from test_engine import ROOT, SandboxCase


class HTTPTests(SandboxCase):
    def setUp(self):
        super().setUp()
        self.server = LocalServer(("127.0.0.1", 0), Controller(self.env, self.base / "runtime"), ROOT / "web")
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.port = self.server.server_address[1]

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=3)
        for job in self.server.controller.jobs.values():
            if job.status == "running":
                job.cancel.set()
                deadline = time.monotonic() + 5
                while job.status == "running" and time.monotonic() < deadline:
                    time.sleep(.01)
        super().tearDown()

    def request(self, method, path, body=None, token=True, extra=None, raw=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        headers = {}
        if token:
            headers["X-Cleaner-Token"] = self.server.token
        if body is not None:
            raw = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        if extra:
            headers.update(extra)
        connection.request(method, path, body=raw, headers=headers)
        response = connection.getresponse()
        data = response.read()
        result = (response.status, dict(response.getheaders()), data)
        connection.close()
        return result

    def json_request(self, method, path, body=None, **kwargs):
        status, headers, data = self.request(method, path, body, **kwargs)
        return status, json.loads(data)

    def do_scan(self):
        status, result = self.json_request("POST", "/api/scan", {"cache_days": 0, "history_days": 0})
        self.assertEqual(status, 202, result)
        scan_id = result["id"]
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            _, result = self.json_request("GET", "/api/job?id=" + scan_id)
            if result["status"] != "running":
                self.assertEqual(result["status"], "completed", result)
                return scan_id
            time.sleep(.02)
        self.fail("scan timeout")

    def test_api_requires_token(self):
        status, result = self.json_request("GET", "/api/info", token=False)
        self.assertEqual(status, 403)
        self.assertIn("token", result["error"])
        status, _ = self.json_request("POST", "/api/scan", {}, token=False)
        self.assertEqual(status, 403)

    def test_cross_site_and_dns_rebinding_rejected(self):
        for headers in ({"Host": "evil.example"}, {"Origin": "https://evil.example"}, {"Sec-Fetch-Site": "cross-site"}):
            status, _ = self.json_request("POST", "/api/scan", {}, extra=headers)
            self.assertEqual(status, 403)

    def test_same_origin_permitted(self):
        status, result = self.json_request("GET", "/api/info", extra={"Origin": f"http://127.0.0.1:{self.port}"})
        self.assertEqual(status, 200)
        self.assertTrue(result["demo"])
        self.assertEqual(len(result["risks"]), 7)

    def test_static_routes_and_csp(self):
        status, headers, data = self.request("GET", "/", token=False)
        self.assertEqual(status, 200)
        self.assertIn("AI Space Cleaner", data.decode("utf-8-sig"))
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        self.assertNotIn("Access-Control-Allow-Origin", headers)
        status, _, script = self.request("GET", "/bootstrap.js", token=False)
        self.assertEqual(status, 200)
        self.assertIn(self.server.token.encode(), script)
        status, _, _ = self.request("GET", "/../../app.py", token=False)
        self.assertEqual(status, 404)

    def test_invalid_content_type_and_json_rejected(self):
        status, _ = self.json_request("POST", "/api/scan", raw=b"{}", extra={"Content-Type": "text/plain"})
        self.assertEqual(status, 400)
        status, _ = self.json_request("POST", "/api/scan", raw=b"not json", extra={"Content-Type": "application/json"})
        self.assertEqual(status, 400)
        status, _ = self.json_request("POST", "/api/scan", raw=b"[]", extra={"Content-Type": "application/json"})
        self.assertEqual(status, 400)

    def test_full_scan_preview_cleanup_and_replay_rejection(self):
        cache = self.write(".codex/cache/http-test.bin", b"cache")
        auth = self.write(".codex/auth.json", b"credential")
        scan_id = self.do_scan()
        status, items = self.json_request("GET", "/api/items?scan_id=" + scan_id + "&category=codex-cache")
        self.assertEqual(status, 200)
        self.assertEqual(items["total"], 1)
        status, plan = self.json_request("POST", "/api/preview", {"scan_id": scan_id, "selection": {"categories": ["codex-cache"]}})
        self.assertEqual(status, 200, plan)
        self.assertEqual(plan["bytes"], 5)
        self.assertTrue(cache.exists())  # Preview is non-destructive.
        status, _ = self.json_request("POST", "/api/cleanup", {"plan_id": plan["id"], "confirmed": False})
        self.assertEqual(status, 400)
        self.assertTrue(cache.exists())
        status, job = self.json_request("POST", "/api/cleanup", {"plan_id": plan["id"], "confirmed": True})
        self.assertEqual(status, 202, job)
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            _, report = self.json_request("GET", "/api/job?id=" + job["id"])
            if report["status"] != "running":
                break
            time.sleep(.01)
        self.assertEqual(report["status"], "completed")
        self.assertFalse(cache.exists())
        self.assertEqual(auth.read_bytes(), b"credential")
        status, _ = self.json_request("POST", "/api/cleanup", {"plan_id": plan["id"], "confirmed": True})
        self.assertEqual(status, 400)

    def test_read_only_server_rejects_cleanup(self):
        cache = self.write(".codex/cache/file.bin")
        scan_id = self.do_scan()
        self.server.read_only = True
        status, _ = self.json_request("POST", "/api/preview", {"scan_id": scan_id, "selection": {"categories": ["codex-cache"]}})
        self.assertEqual(status, 400)
        status, _ = self.json_request("POST", "/api/cleanup", {"plan_id": "fake", "confirmed": True})
        self.assertEqual(status, 400)
        self.assertTrue(cache.exists())

    def test_json_csv_export_and_category_filter(self):
        self.write(".claude/debug/demo.log", b"claude")
        self.write("Downloads/keep.bin", b"download")
        scan_id = self.do_scan()
        status, result = self.json_request("GET", "/api/items?scan_id=" + scan_id + "&group=ai")
        self.assertEqual(status, 200)
        self.assertEqual(result["total"], 1)
        status, headers, data = self.request("GET", "/api/report?scan_id=" + scan_id + "&format=csv")
        self.assertEqual(status, 200)
        self.assertTrue(data.startswith(b"\xef\xbb\xbf"))
        self.assertIn("demo.log", data.decode("utf-8-sig"))
        self.assertIn("attachment", headers["Content-Disposition"])
        status, report = self.json_request("GET", "/api/report?scan_id=" + scan_id)
        self.assertEqual(status, 200)
        self.assertEqual(len(report["items"]), 2)

    def test_invalid_page_parameters_are_client_errors(self):
        scan_id = self.do_scan()
        for suffix in ("&page=abc", "&page=0", "&page_size=300", "&risk=8"):
            status, _ = self.json_request("GET", "/api/items?scan_id=" + scan_id + suffix)
            self.assertEqual(status, 400)
