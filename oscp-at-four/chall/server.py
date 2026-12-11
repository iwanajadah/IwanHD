"""Review and export service for the OSCP+ at four challenge."""
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


STATE = {"reviews": {}, "plans": {}, "events": {}, "threads": [],
         "flag": Path(os.environ.get("FLAG_PATH", "/srv/flag.txt")).read_text().strip()}
LOCK = threading.RLock()
KEY = secrets.token_bytes(32)
PORT = int(os.environ.get("PROTOTYPE_PORT", "8137"))
ROOT = f"http://127.0.0.1:{PORT}"
WEB = Path(__file__).parent / "web"


def bot_visit(rid):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        try:
            context = browser.new_context()
            context.add_cookies([{"name": "review", "value": STATE["reviews"][rid]["cookie"],
                                  "url": ROOT, "httpOnly": True}])
            page = context.new_page()
            page.goto(ROOT + "/page/" + rid, wait_until="load")
            page.wait_for_timeout(20000)
        finally:
            browser.close()


def stable_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def graph_nodes(plan):
    if not isinstance(plan, dict) or set(plan) != {"entry", "nodes"}:
        raise ValueError("invalid plan envelope")
    nodes = plan["nodes"]
    if not isinstance(plan["entry"], str) or not isinstance(nodes, list) or not 2 <= len(nodes) <= 20:
        raise ValueError("invalid graph")
    directory = {}
    for node in nodes:
        if not isinstance(node, dict) or not isinstance(node.get("id"), str):
            raise ValueError("invalid node")
        if not 1 <= len(node["id"]) <= 24:
            raise ValueError("invalid id")
        if node["id"] in directory:
            raise ValueError("duplicate node id")
        directory[node["id"]] = node
    return directory


def walk(plan):
    directory = graph_nodes(plan)
    cursor = plan["entry"]
    seen = set()
    for _ in range(21):
        if cursor in seen:
            raise ValueError("cycle")
        seen.add(cursor)
        node = directory.get(cursor)
        if node is None:
            raise ValueError("missing node")
        if node.get("kind") == "route" and {"id", "kind", "next"} <= set(node) <= {"id", "kind", "next", "caption"}:
            if not isinstance(node["next"], str):
                raise ValueError("invalid edge")
            cursor = node["next"]
            continue
        if node.get("kind") == "read" and {"id", "kind", "source"} <= set(node) <= {"id", "kind", "source", "caption"}:
            return node["source"]
        raise ValueError("invalid node type")
    raise ValueError("graph too deep")


def review_plan(plan):
    return walk(plan) == "public"


def execute_plan(plan):
    source = walk(plan)
    if source == "public":
        return "PUBLIC: academy practice badge\n"
    if source == "private":
        return STATE["flag"] + "\n"
    raise ValueError("unsupported source")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_):
        pass

    def send(self, status, body, typ="application/json", headers=()):
        if not isinstance(body, bytes):
            body = stable_json(body)
        self.send_response(status)
        self.send_header("Content-Type", typ)
        self.send_header("Content-Length", str(len(body)))
        for key, value in headers:
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= 200000:
            raise ValueError("invalid body size")
        return self.rfile.read(length)

    def review(self, rid):
        value = STATE["reviews"].get(rid)
        if value is None:
            raise ValueError("unknown review")
        return value

    def do_GET(self):
        parts = urlsplit(self.path).path.strip("/").split("/")
        try:
            with LOCK:
                if parts == [""]:
                    return self.send(200, (WEB / "index.html").read_bytes(), "text/html; charset=utf-8")
                if parts == ["assets", "app.css"]:
                    return self.send(200, (WEB / "app.css").read_bytes(), "text/css; charset=utf-8")
                if parts == ["assets", "app.js"]:
                    return self.send(200, (WEB / "app.js").read_bytes(), "text/javascript; charset=utf-8")
                if parts == ["assets", "reviewer.js"]:
                    return self.send(200, (WEB / "reviewer.js").read_bytes(), "text/javascript; charset=utf-8")
                if parts == ["health"]:
                    return self.send(200, {"ok": True})
                if parts[:1] == ["page"] and len(parts) == 2:
                    rid = parts[1]
                    review = self.review(rid)
                    policy = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-src 'self'; base-uri 'none'"
                    html = ("<!doctype html><html><head><meta charset=\"utf-8\"><title>Academy badge review</title></head>"
                            + "<body data-review-id=\"" + rid + "\"><section id=canvas></section>"
                            + "<script src=\"/assets/reviewer.js\" defer></script></body></html>")
                    return self.send(200, html.encode(), "text/html", (("Content-Security-Policy", policy),))
                if parts[:1] == ["fragment"] and len(parts) == 3:
                    review = self.review(parts[1])
                    phase = int(parts[2])
                    return self.send(200, review["fragments"][phase].encode(), "text/plain; charset=utf-8", (
                        ("X-Content-Type-Options", "nosniff"),
                        ("Content-Security-Policy", "default-src 'none'; script-src 'none'; frame-ancestors 'none'"),
                    ))
                if parts[:1] == ["hits"] and len(parts) == 2:
                    review = self.review(parts[1])
                    return self.send(200, {"hits": sorted(review["hits"]), "ticket": review["ticket"]})
            return self.send(404, {"error": "missing"})
        except (ValueError, IndexError):
            return self.send(404, {"error": "missing"})

    def do_POST(self):
        parts = urlsplit(self.path).path.strip("/").split("/")
        try:
            raw = self.body()
            with LOCK:
                if parts == ["reviews"]:
                    rid = secrets.token_hex(12)
                    cookie = secrets.token_hex(24)
                    STATE["reviews"][rid] = {"fragments": ["", ""], "hits": set(), "cookie": cookie,
                                              "ticket": None, "started": False}
                    # The local browser harness receives the cookie from server state.
                    return self.send(201, {"id": rid})
                if parts[:1] == ["fragment"] and len(parts) == 3:
                    review = self.review(parts[1])
                    phase = int(parts[2])
                    if phase not in (0, 1) or review["fragments"][phase]:
                        raise ValueError("phase immutable")
                    review["fragments"][phase] = raw.decode()
                    return self.send(201, {"ok": True})
                if parts[:1] == ["launch"] and len(parts) == 2:
                    review = self.review(parts[1])
                    if review["started"] or not review["fragments"][0]:
                        raise ValueError("review unavailable")
                    review["started"] = True
                    worker = threading.Thread(target=bot_visit, args=(parts[1],), daemon=False)
                    STATE["threads"].append(worker)
                    worker.start()
                    return self.send(202, {"status": "started"})
                if parts == ["plans"]:
                    plan = json.loads(raw)
                    graph_nodes(plan)
                    pid = secrets.token_hex(12)
                    STATE["plans"][pid] = {"plan": plan, "raw": raw}
                    return self.send(201, {"id": pid})
                if parts[:1] == ["retouch"] and len(parts) == 2:
                    plan = STATE["plans"][parts[1]]
                    edit = json.loads(raw)
                    if not isinstance(edit, dict) or set(edit) != {"node", "changes"} or not isinstance(edit["node"], str):
                        raise ValueError("invalid retouch")
                    changes = edit["changes"]
                    if not isinstance(changes, dict) or not isinstance(changes.get("caption"), str) or len(changes["caption"]) > 120:
                        raise ValueError("caption required")
                    node = graph_nodes(plan["plan"])[edit["node"]]
                    node.update(changes)
                    return self.send(200, {"ok": True})
                if parts[:1] == ["approve"] and len(parts) == 2:
                    review = self.review(parts[1])
                    if self.headers.get("Cookie") != "review=" + review["cookie"]:
                        return self.send(403, {"error": "reviewer required"})
                    pid = json.loads(raw)["id"]
                    plan = STATE["plans"][pid]
                    if not review_plan(plan["plan"]):
                        return self.send(422, {"error": "not public"})
                    digest = hashlib.sha256(plan["raw"]).hexdigest()
                    ticket = hmac.new(KEY, (pid + ":" + digest).encode(), hashlib.sha256).hexdigest()
                    review["ticket"] = ticket
                    review["hits"].add("approved:" + pid)
                    return self.send(200, {"ticket": ticket})
                if parts == ["execute"]:
                    message = json.loads(raw)
                    pid = message["id"]
                    plan = STATE["plans"][pid]
                    digest = hashlib.sha256(plan["raw"]).hexdigest()
                    expected = hmac.new(KEY, (pid + ":" + digest).encode(), hashlib.sha256).hexdigest()
                    if not hmac.compare_digest(message.get("ticket", ""), expected):
                        return self.send(403, {"error": "bad ticket"})
                    return self.send(200, {"output": execute_plan(plan["plan"])})
            return self.send(404, {"error": "missing"})
        except (ValueError, KeyError, IndexError, UnicodeDecodeError, json.JSONDecodeError):
            return self.send(400, {"error": "invalid request"})


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
