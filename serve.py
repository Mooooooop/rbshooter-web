import http.server
import socketserver
import os
from functools import partial

ROOT = r"D:\D盘工作区合集\游戏大梦想\WebFPS"
PORT = 8090

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
    })

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        print("%s - %s" % (self.address_string(), fmt % args), flush=True)

os.chdir(ROOT)
socketserver.ThreadingTCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("0.0.0.0", PORT), partial(Handler, directory=ROOT)) as httpd:
    print("SERVING", ROOT, "http://0.0.0.0:%d/" % PORT, flush=True)
    httpd.serve_forever()
