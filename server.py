#!/usr/bin/env python3
"""
Engagement Carpool Organizer - local server.

Serves the static frontend and persists state to data.yaml.

Endpoints:
  GET  /              -> index.html
  GET  /style.css     -> styles
  GET  /app.js        -> frontend logic
  GET  /api/data      -> current state as JSON (loaded from data.yaml)
  POST /api/data      -> save JSON body to data.yaml (auto-save)

Run:  python3 server.py   (then open http://localhost:8000)
"""

import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    import yaml
except ImportError:
    sys.exit(
        "PyYAML is required. Install it with:\n"
        "    python3 -m pip install --user pyyaml"
    )

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data.yaml")
EXAMPLE_FILE = os.path.join(BASE_DIR, "data.example.yaml")
PORT = int(os.environ.get("PORT", "8000"))

# Lock so concurrent save requests don't corrupt the file.
_FILE_LOCK = threading.Lock()

STATIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/style.css": ("style.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8"),
}


def default_data():
    """Initial seed used only when data.yaml does not exist yet."""
    return {
        "title": "Our Engagement \u2013 Carpool Plan",
        "cars": [],
        "unconfirmed": [],
        "needRide": [],
        "selfArranged": [],
    }


def load_data():
    if not os.path.exists(DATA_FILE):
        # First run: seed from the bundled example if available.
        if os.path.exists(EXAMPLE_FILE):
            with open(EXAMPLE_FILE, "r", encoding="utf-8") as f:
                data = yaml.safe_load(f)
            if not isinstance(data, dict):
                data = default_data()
        else:
            data = default_data()
        save_data(data)
        return data
    with _FILE_LOCK:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)
    if not isinstance(data, dict):
        data = default_data()
    # Make sure expected keys exist so the frontend never breaks.
    data.setdefault("title", "Our Engagement \u2013 Carpool Plan")
    data.setdefault("cars", [])
    data.setdefault("unconfirmed", [])
    data.setdefault("needRide", [])
    data.setdefault("selfArranged", [])
    return data


def save_data(data):
    with _FILE_LOCK:
        tmp = DATA_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            yaml.safe_dump(
                data,
                f,
                allow_unicode=True,
                sort_keys=False,
                default_flow_style=False,
            )
        os.replace(tmp, DATA_FILE)


class Handler(BaseHTTPRequestHandler):
    # Quieter logging
    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def _send(self, code, body, content_type="application/json; charset=utf-8"):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0]

        if path == "/api/data":
            try:
                self._send(200, json.dumps(load_data()))
            except Exception as exc:  # noqa: BLE001
                self._send(500, json.dumps({"error": str(exc)}))
            return

        if path in STATIC_FILES:
            filename, ctype = STATIC_FILES[path]
            full = os.path.join(BASE_DIR, filename)
            if os.path.exists(full):
                with open(full, "rb") as f:
                    self._send(200, f.read(), ctype)
            else:
                self._send(404, "Not found", "text/plain; charset=utf-8")
            return

        self._send(404, "Not found", "text/plain; charset=utf-8")

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path != "/api/data":
            self._send(404, json.dumps({"error": "not found"}))
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length else b"{}"
            data = json.loads(raw.decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError("payload must be an object")
            save_data(data)
            self._send(200, json.dumps({"ok": True}))
        except Exception as exc:  # noqa: BLE001
            self._send(400, json.dumps({"error": str(exc)}))


def main():
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    url = "http://localhost:%d" % PORT
    print("Engagement Carpool Organizer running at %s" % url)
    print("Data file: %s" % DATA_FILE)
    print("Press Ctrl+C to stop.")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping...")
        httpd.shutdown()


if __name__ == "__main__":
    main()
