from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import mimetypes

ROOT = Path(__file__).resolve().parent
ALLOWED_EXTENSIONS = {".html"}

class PortfolioSaveHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = path.split("?", 1)[0].split("#", 1)[0]
        path = path.lstrip("/") or "index.html"
        return str((ROOT / path).resolve())

    def do_POST(self):
        if self.path != "/__save-page":
            self.send_error(404)
            return

        length = int(self.headers.get("Content-Length", "0"))
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            requested_path = payload.get("path") or "/index.html"
            html = payload.get("html") or ""
        except Exception:
            self.send_error(400, "Invalid save payload")
            return

        target_name = requested_path.split("?", 1)[0].split("#", 1)[0].lstrip("/") or "index.html"
        target = (ROOT / target_name).resolve()

        if ROOT not in target.parents and target != ROOT:
            self.send_error(403, "Save path is outside the portfolio folder")
            return
        if target.suffix not in ALLOWED_EXTENSIONS:
            self.send_error(400, "Only HTML files can be saved")
            return
        if not html.startswith("<!doctype html>"):
            self.send_error(400, "Refusing to save invalid HTML")
            return

        target.write_text(html, encoding="utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"saved": True, "file": target.name}).encode("utf-8"))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

if __name__ == "__main__":
    mimetypes.add_type("text/javascript", ".js")
    server = ThreadingHTTPServer(("127.0.0.1", 5001), PortfolioSaveHandler)
    print("Portfolio local save server running at http://127.0.0.1:5001")
    server.serve_forever()
