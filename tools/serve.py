"""本機預覽用的靜態伺服器，關閉快取，改完檔案重新整理就會生效。用法：python3 tools/serve.py [port] [目錄]"""
import functools
import http.server
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8111
root = sys.argv[2] if len(sys.argv) > 2 else "."
handler = functools.partial(NoCacheHandler, directory=root)
http.server.ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
