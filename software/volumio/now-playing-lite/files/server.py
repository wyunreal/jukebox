#!/usr/bin/env python3
"""now-playing-lite - static server for the jukebox touch Now Playing app.

The app itself is a small React bundle built at install time with Yarn. This
server only serves files from ROOT on localhost; it deliberately has no API
proxy and no third-party dependencies.

  GET /healthz -> {"ok": true}

Environment:
  JNP_HOST  bind address (default 127.0.0.1)
  JNP_PORT  port         (default 3212)
  JNP_ROOT  web root     (default <script dir>/web)
"""

from __future__ import annotations

import json
import os
import posixpath
import sys
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HOST = os.environ.get("JNP_HOST", "127.0.0.1")
PORT = int(os.environ.get("JNP_PORT", "3212"))
ROOT = os.path.abspath(
    os.environ.get(
        "JNP_ROOT",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "web"),
    )
)


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, *args):
        # Keep the journal quiet; failures are visible through the service state.
        pass

    def do_GET(self) -> None:  # noqa: N802
        path = urllib.parse.urlsplit(self.path).path
        if path == "/healthz":
            body = json.dumps({"ok": True}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        # The app is a single page. Send extension-less paths to index.html so
        # a future deep link (e.g. /queue) keeps working without extra routes.
        if path != "/" and not posixpath.splitext(path)[1]:
            self.path = "/index.html"

        super().do_GET()

    def end_headers(self):
        path = urllib.parse.urlsplit(self.path).path
        if path in ("/", "/healthz") or path.endswith(".html"):
            self.send_header("Cache-Control", "no-store")
        elif "/assets/" in path:
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        else:
            self.send_header("Cache-Control", "public, max-age=3600")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


def main() -> None:
    if not os.path.isdir(ROOT):
        print(f"web root not found: {ROOT}", file=sys.stderr)
        raise SystemExit(1)
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    print(f"now-playing-lite listening on {HOST}:{PORT} (root={ROOT})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
