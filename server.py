from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import tempfile
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


DATA_FILE = Path(__file__).with_name("shared-state.json")
STAFF_TOKEN = os.environ.get("STAFF_TOKEN", "zELc-FUCqp9_uw3tvZqmSlBN")
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "2VSHrcLUK8TVwdKpGWrkZ00S")
SHEETS_WEBAPP_URL = os.environ.get("SHEETS_WEBAPP_URL", "")
SHEETS_SECRET = os.environ.get("SHEETS_SECRET", "visit-scheduler-sheets-2026")
PUBLIC_FILES = {"index.html", "styles.css", "app.js"}
TOKENS = {
    "staff": STAFF_TOKEN,
    "admin": ADMIN_TOKEN,
}


def sheets_url():
    if not SHEETS_WEBAPP_URL:
        return ""
    query = urlencode({"secret": SHEETS_SECRET})
    separator = "&" if "?" in SHEETS_WEBAPP_URL else "?"
    return f"{SHEETS_WEBAPP_URL}{separator}{query}"


def load_state():
    url = sheets_url()
    if url:
        try:
            with urlopen(Request(url, method="GET"), timeout=12) as response:
                return response.read() or b"{}"
        except URLError:
            pass
    if DATA_FILE.exists():
        return DATA_FILE.read_bytes()
    return b"{}"


def load_state_json():
    try:
        return json.loads(load_state() or b"{}")
    except json.JSONDecodeError:
        return {}


def save_state(payload):
    url = sheets_url()
    if url:
        request = Request(
            url,
            data=json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8"),
            headers={"Content-Type": "application/json; charset=utf-8"},
            method="POST",
        )
        with urlopen(request, timeout=15):
            pass
        return
    fd, tmp_name = tempfile.mkstemp(dir=DATA_FILE.parent, prefix=".shared-state-", suffix=".json")
    with open(fd, "w", encoding="utf-8") as tmp:
        json.dump(payload, tmp, ensure_ascii=False, separators=(",", ":"))
    Path(tmp_name).replace(DATA_FILE)


def is_valid(role, token):
    return TOKENS.get(role) == token


def state_for_role(role, state):
    if not state.get("month"):
        return {}
    if role == "admin":
        return state
    base = {
        "month": state.get("month"),
        "selectedDate": state.get("selectedDate"),
        "adminTeamFilter": "all",
        "teams": state.get("teams", ["未設定"]),
    }
    if role == "staff":
        base.update({
            "activeStaffId": state.get("activeStaffId", "new"),
            "activeClientId": state.get("activeClientId", "new"),
            "staff": state.get("staff", []),
            "clients": state.get("clients", []),
            "staffSlots": state.get("staffSlots", {}),
            "clientSlots": state.get("clientSlots", {}),
            "staffMonthMemos": state.get("staffMonthMemos", {}),
            "clientMonthMemos": state.get("clientMonthMemos", {}),
            "clientMarks": state.get("clientMarks", {}),
        })
    return base


def merge_state_for_role(role, current, incoming):
    if role == "admin":
        return incoming
    for key in ["month", "selectedDate", "teams"]:
        if key in incoming:
            current[key] = incoming[key]
    if role == "staff":
        for key in [
            "activeStaffId",
            "activeClientId",
            "staff",
            "clients",
            "staffSlots",
            "clientSlots",
            "staffMonthMemos",
            "clientMonthMemos",
            "clientMarks",
        ]:
            if key in incoming:
                current[key] = incoming[key]
    return current


class SchedulerHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        api = self.api_match()
        if api:
            role, token = api
            if not is_valid(role, token):
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            payload = state_for_role(role, load_state_json())
            self.wfile.write(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
            return
        if self.path in {"/", "/index.html", "/api/state"}:
            self.send_error(404)
            return
        app = self.app_match()
        if app:
            role, token, requested = app
            if not is_valid(role, token):
                self.send_error(404)
                return
            if not requested:
                self.send_response(302)
                self.send_header("Location", f"/{role}/{token}/")
                self.end_headers()
                return
            if requested == "/":
                self.path = "/index.html"
                return super().do_GET()
            asset = requested.removeprefix("/").split("?", 1)[0]
            if asset in PUBLIC_FILES:
                self.path = f"/{asset}"
                return super().do_GET()
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        api = self.api_match()
        if not api:
            self.send_error(404)
            return
        role, token = api
        if not is_valid(role, token):
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", "0"))
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            self.send_error(400, "Invalid JSON")
            return
        if role not in {"admin", "share"}:
            payload = merge_state_for_role(role, load_state_json(), payload)
        try:
            save_state(payload)
        except URLError:
            self.send_error(502, "Could not save to Google Sheets")
            return
        self.send_response(204)
        self.end_headers()

    def api_match(self):
        parts = self.path.split("?", 1)[0].strip("/").split("/")
        if len(parts) == 4 and parts[0] == "api" and parts[3] == "state":
            return parts[1], parts[2]
        return None

    def app_match(self):
        path = self.path.split("?", 1)[0]
        parts = path.strip("/").split("/", 2)
        if len(parts) >= 2 and parts[0] in {"staff", "admin"}:
            requested = "/" + parts[2] if len(parts) == 3 else ""
            if path.endswith("/") and len(parts) == 2:
                requested = "/"
            return parts[0], parts[1], requested
        return None


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), SchedulerHandler)
    print(f"Visit nursing scheduler is running at http://0.0.0.0:{port}/")
    server.serve_forever()
