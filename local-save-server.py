from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import mimetypes
import re
import subprocess
from datetime import datetime

ROOT = Path(__file__).resolve().parent
ALLOWED_EXTENSIONS = {".html"}

def run_git(args, check=True):
    return subprocess.run(
        ["git", *args],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=check,
    )


def github_status():
    if not (ROOT / ".git").exists():
        return {
            "ready": False,
            "message": "Connect this folder to your GitHub repo first",
        }

    remote = run_git(["remote", "get-url", "origin"], check=False).stdout.strip()
    if not remote:
        return {
            "ready": False,
            "message": "Add your GitHub repository link first",
        }

    return {"ready": True, "message": "Ready to publish", "remote": remote}



def sanitize_saved_html(html):
    html = re.sub(r' class="is-active"', ' class=""', html)
    html = re.sub(r'<button class="edit-button publish"[^>]*>Publish to GitHub</button>', '', html)
    html = re.sub(
        r'<button class="edit-button" type="button" data-edit-toggle="">.*?</button>',
        '<button class="edit-button" type="button" data-edit-toggle="">Edit</button>',
        html,
        count=1,
    )
    html = re.sub(
        r'<span class="edit-status" data-edit-status="">.*?</span>',
        '<span class="edit-status" data-edit-status="">Click Edit to update text</span>',
        html,
        count=1,
    )
    html = re.sub(r'script\.js\?v=\d+', 'script.js?v=54', html)
    html = re.sub(r'styles\.css\?v=\d+', 'styles.css?v=75', html)
    return html

class PortfolioSaveHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = path.split("?", 1)[0].split("#", 1)[0]
        path = path.lstrip("/") or "index.html"
        return str((ROOT / path).resolve())

    def do_POST(self):
        if self.path == "/__save-page":
            self.save_page()
            return
        if self.path == "/__publish-github":
            self.publish_to_github()
            return
        self.send_error(404)

    def do_GET(self):
        if self.path == "/__github-status":
            self.write_json(github_status())
            return
        super().do_GET()

    def write_json(self, payload, status=200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode("utf-8"))

    def save_page(self):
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

        target.write_text(sanitize_saved_html(html), encoding="utf-8")
        self.write_json({"saved": True, "file": target.name})

    def publish_to_github(self):
        status = github_status()
        if not status["ready"]:
            self.write_json({"ok": False, "message": status["message"]}, 409)
            return

        try:
            run_git(["add", "-A"])
            changes = run_git(["status", "--porcelain"]).stdout.strip()
            if not changes:
                self.write_json({"ok": True, "message": "No new changes to publish"})
                return

            timestamp = datetime.now().strftime("%Y-%m-%d %H:%M")
            run_git(["commit", "-m", f"Update portfolio ({timestamp})"])
            branch = run_git(["branch", "--show-current"]).stdout.strip() or "main"
            upstream = run_git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"], check=False).stdout.strip()
            if upstream:
                run_git(["push"])
            else:
                run_git(["push", "-u", "origin", branch])
            self.write_json({"ok": True, "message": "Published to GitHub"})
        except subprocess.CalledProcessError as error:
            detail = (error.stderr or error.stdout or "").strip()
            message = detail.splitlines()[-1] if detail else "GitHub publish failed"
            self.write_json({"ok": False, "message": message}, 500)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

if __name__ == "__main__":
    mimetypes.add_type("text/javascript", ".js")
    server = ThreadingHTTPServer(("127.0.0.1", 5001), PortfolioSaveHandler)
    print("Portfolio local save server running at http://127.0.0.1:5001")
    server.serve_forever()
