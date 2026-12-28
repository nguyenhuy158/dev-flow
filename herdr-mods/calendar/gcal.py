#!/usr/bin/env python3
import argparse
import base64
import hashlib
import html
import http.server
import json
import os
import re
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, time, timedelta

CONFIG_DIR = os.path.expanduser("~/.config/herdr-calendar")
CLIENT_FILE = os.path.join(CONFIG_DIR, "client.json")
TOKENS_FILE = os.path.join(CONFIG_DIR, "tokens.json")
LOG_FILE = os.path.join(CONFIG_DIR, "calendar.log")
LOG_MAX_BYTES = 200_000
LOGGED_FIELDS = ("account", "id", "response")
QUIET_WHEN_OK = ("list", "log")
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
API_BASE = "https://www.googleapis.com/calendar/v3/calendars/primary"
SCOPE = "https://www.googleapis.com/auth/calendar"
LOOPBACK_HOST = "127.0.0.1"
PKCE_VERIFIER_BYTES = 64
STATE_BYTES = 16
REQUEST_TIMEOUT_SECONDS = 20
READ_ATTEMPTS = 3
MAX_RESULTS = 250
SEND_UPDATES = "all"
RESPONSES = ("accepted", "declined", "tentative")
PRIVATE_FILE_MODE = 0o600
PRIVATE_DIR_MODE = 0o700
CLOCK_FORMAT = "%H:%M"
NO_TITLE = "(no title)"
TAG_PATTERN = re.compile(r"<[^>]+>")
BLOCK_BREAK_PATTERN = re.compile(r"<(br|/p|/div|/li)[^>]*>", re.IGNORECASE)
DESCRIPTION_LIMIT = 600
CALLBACK_DONE = b"Signed in. You can close this tab."
CALLBACK_FAILED = b"Sign-in failed. Check the terminal."


class CalendarError(Exception):
    pass


def read_json(path):
    try:
        with open(path) as handle:
            return json.load(handle)
    except FileNotFoundError:
        return None


def write_private_json(path, data):
    os.makedirs(os.path.dirname(path), mode=PRIVATE_DIR_MODE, exist_ok=True)
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, PRIVATE_FILE_MODE)
    with os.fdopen(descriptor, "w") as handle:
        json.dump(data, handle, indent=2)


def oauth_client():
    raw = read_json(CLIENT_FILE)
    if raw is None:
        raise CalendarError(
            f"Missing {CLIENT_FILE}: save the Google OAuth desktop client JSON there"
        )
    return raw.get("installed") or raw["web"]


def load_tokens():
    return read_json(TOKENS_FILE) or {}


def open_request(request, attempts):
    for attempt in range(attempts):
        try:
            return urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS)
        except urllib.error.HTTPError:
            raise
        except OSError:
            if attempt == attempts - 1:
                raise


def post_form(url, form):
    request = urllib.request.Request(url, data=urllib.parse.urlencode(form).encode())
    try:
        with open_request(request, READ_ATTEMPTS) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise CalendarError(f"{url}: {error.code} {error.read().decode()}") from error


def access_token(refresh_token):
    client = oauth_client()
    return post_form(
        TOKEN_URL,
        {
            "client_id": client["client_id"],
            "client_secret": client["client_secret"],
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        },
    )["access_token"]


def api(token, method, path="", query=None, body=None):
    url = API_BASE + path + ("?" + urllib.parse.urlencode(query) if query else "")
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    request = urllib.request.Request(url, data=data, method=method, headers=headers)
    attempts = READ_ATTEMPTS if method == "GET" else 1
    try:
        with open_request(request, attempts) as response:
            payload = response.read()
    except urllib.error.HTTPError as error:
        raise CalendarError(
            f"{method} {path or '/'}: {error.code} {error.read().decode()}"
        ) from error
    return json.loads(payload) if payload else None


def split_when(when):
    if "date" in when:
        return when["date"], ""
    moment = datetime.fromisoformat(when["dateTime"]).astimezone()
    return moment.date().isoformat(), moment.strftime(CLOCK_FORMAT)


def plain_text(markup):
    text = html.unescape(TAG_PATTERN.sub("", BLOCK_BREAK_PATTERN.sub("\n", markup)))
    lines = [" ".join(line.split()) for line in text.splitlines()]
    return "\n".join(line for line in lines if line)[:DESCRIPTION_LIMIT]


def normalize_event(raw, account):
    start_date, start_time = split_when(raw["start"])
    end_date, end_time = split_when(raw["end"])
    attendees = raw.get("attendees", [])
    me = next((entry for entry in attendees if entry.get("self")), None)
    return {
        "account": account,
        "id": raw["id"],
        "title": raw.get("summary", NO_TITLE),
        "start_date": start_date,
        "start_time": start_time,
        "end_date": end_date,
        "end_time": end_time,
        "all_day": "date" in raw["start"],
        "location": raw.get("location", ""),
        "attendees": [entry["email"] for entry in attendees if not entry.get("self")],
        "guests": [
            {
                "email": entry["email"],
                "name": entry.get("displayName", ""),
                "status": entry.get("responseStatus", ""),
            }
            for entry in attendees
            if not entry.get("self")
        ],
        "description": plain_text(raw.get("description", "")),
        "meet_link": raw.get("hangoutLink", ""),
        "organizer_name": raw.get("organizer", {}).get("displayName")
        or raw.get("organizer", {}).get("email", ""),
        "self_status": me.get("responseStatus", "") if me else "",
        "organizer": bool(raw.get("organizer", {}).get("self")),
        "link": raw.get("htmlLink", ""),
    }


def timed(day, clock):
    return {
        "dateTime": datetime.fromisoformat(f"{day}T{clock}").astimezone().isoformat()
    }


def event_times(fields):
    day = fields["date"]
    if not fields["start_time"]:
        next_day = (date.fromisoformat(day) + timedelta(days=1)).isoformat()
        return {"date": day}, {"date": next_day}
    end_time = fields["end_time"] or fields["start_time"]
    if time.fromisoformat(end_time) < time.fromisoformat(fields["start_time"]):
        raise CalendarError("End must not be before start")
    return timed(day, fields["start_time"]), timed(day, end_time)


def merge_attendees(existing, emails):
    known = {entry["email"]: entry for entry in existing if not entry.get("self")}
    mine = [entry for entry in existing if entry.get("self")]
    return mine + [known.get(email, {"email": email}) for email in emails]


def with_self_response(attendees, response):
    return [
        {**entry, "responseStatus": response} if entry.get("self") else entry
        for entry in attendees
    ]


def event_body(fields, existing_attendees=()):
    start, end = event_times(fields)
    body = {
        "summary": fields["title"],
        "location": fields["location"],
        "start": start,
        "end": end,
    }
    attendees = merge_attendees(list(existing_attendees), fields["attendees"])
    if attendees:
        body["attendees"] = attendees
    return body


def list_account(account, refresh_token, start, days):
    token = access_token(refresh_token)
    midnight = datetime.combine(start, time.min).astimezone()
    raw = api(
        token,
        "GET",
        "/events",
        {
            "timeMin": midnight.isoformat(),
            "timeMax": (midnight + timedelta(days=days)).isoformat(),
            "singleEvents": "true",
            "orderBy": "startTime",
            "maxResults": MAX_RESULTS,
        },
    )
    return [
        normalize_event(item, account)
        for item in raw.get("items", [])
        if item.get("status") != "cancelled"
    ]


def command_list(args):
    tokens = load_tokens()
    start = date.fromisoformat(args.start) if args.start else date.today()
    events, errors = [], {}

    def fetch(account):
        try:
            return (
                account,
                list_account(account, tokens[account], start, args.days),
                None,
            )
        except (CalendarError, OSError) as error:
            return account, [], str(error)

    with ThreadPoolExecutor(max_workers=max(len(tokens), 1)) as pool:
        for account, items, error in pool.map(fetch, sorted(tokens)):
            events += items
            if error:
                errors[account] = error
    return {"accounts": sorted(tokens), "events": events, "errors": errors}


def account_token(account):
    return access_token(load_tokens()[account])


def command_create(args):
    fields = json.loads(args.fields)
    api(
        account_token(args.account),
        "POST",
        "/events",
        {"sendUpdates": SEND_UPDATES},
        event_body(fields),
    )
    return {"ok": True}


def command_update(args):
    fields = json.loads(args.fields)
    token = account_token(args.account)
    current = api(token, "GET", f"/events/{args.id}")
    body = event_body(fields, current.get("attendees", []))
    api(token, "PATCH", f"/events/{args.id}", {"sendUpdates": SEND_UPDATES}, body)
    return {"ok": True}


def command_delete(args):
    api(
        account_token(args.account),
        "DELETE",
        f"/events/{args.id}",
        {"sendUpdates": SEND_UPDATES},
    )
    return {"ok": True}


def command_rsvp(args):
    token = account_token(args.account)
    current = api(token, "GET", f"/events/{args.id}")
    attendees = with_self_response(current.get("attendees", []), args.response)
    api(
        token,
        "PATCH",
        f"/events/{args.id}",
        {"sendUpdates": SEND_UPDATES},
        {"attendees": attendees},
    )
    return {"ok": True}


class CallbackHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.server.params = dict(
            urllib.parse.parse_qsl(urllib.parse.urlparse(self.path).query)
        )
        ok = "code" in self.server.params
        self.send_response(200 if ok else 400)
        self.end_headers()
        self.wfile.write(CALLBACK_DONE if ok else CALLBACK_FAILED)

    def log_message(self, *_):
        return


def pkce_challenge(verifier):
    digest = hashlib.sha256(verifier.encode()).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


def command_auth(_args):
    client = oauth_client()
    verifier = secrets.token_urlsafe(PKCE_VERIFIER_BYTES)
    state = secrets.token_urlsafe(STATE_BYTES)
    server = http.server.HTTPServer((LOOPBACK_HOST, 0), CallbackHandler)
    redirect = f"http://{LOOPBACK_HOST}:{server.server_port}"
    url = (
        AUTH_URL
        + "?"
        + urllib.parse.urlencode(
            {
                "client_id": client["client_id"],
                "redirect_uri": redirect,
                "response_type": "code",
                "scope": SCOPE,
                "access_type": "offline",
                "prompt": "consent select_account",
                "code_challenge": pkce_challenge(verifier),
                "code_challenge_method": "S256",
                "state": state,
            }
        )
    )
    print(f"Open if the browser does not: {url}", file=sys.stderr)
    webbrowser.open(url)
    server.handle_request()
    params = server.params
    if params.get("state") != state or "code" not in params:
        raise CalendarError(f"Sign-in failed: {params.get('error', 'state mismatch')}")
    grant = post_form(
        TOKEN_URL,
        {
            "client_id": client["client_id"],
            "client_secret": client["client_secret"],
            "code": params["code"],
            "code_verifier": verifier,
            "redirect_uri": redirect,
            "grant_type": "authorization_code",
        },
    )
    account = api(grant["access_token"], "GET")["id"]
    tokens = load_tokens()
    tokens[account] = grant["refresh_token"]
    write_private_json(TOKENS_FILE, tokens)
    return {"account": account}


def append_log(line):
    os.makedirs(os.path.dirname(LOG_FILE), mode=PRIVATE_DIR_MODE, exist_ok=True)
    if os.path.exists(LOG_FILE) and os.path.getsize(LOG_FILE) > LOG_MAX_BYTES:
        os.replace(LOG_FILE, LOG_FILE + ".old")
    stamp = datetime.now().astimezone().isoformat(timespec="seconds")
    with open(LOG_FILE, "a") as handle:
        handle.write(f"{stamp} {line}\n")


def describe(args):
    fields = [
        f"{key}={getattr(args, key, None)}"
        for key in LOGGED_FIELDS
        if getattr(args, key, None)
    ]
    return " ".join([args.command, *fields])


def command_log(args):
    append_log(f"ui {args.message}")
    return {"ok": True}


def build_parser():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("auth").set_defaults(run=command_auth)
    logging_command = commands.add_parser("log")
    logging_command.add_argument("--message", required=True)
    logging_command.set_defaults(run=command_log)
    listing = commands.add_parser("list")
    listing.add_argument("--days", type=int, required=True)
    listing.add_argument("--start")
    listing.set_defaults(run=command_list)
    for name, run, needs_id, needs_fields in (
        ("create", command_create, False, True),
        ("update", command_update, True, True),
        ("delete", command_delete, True, False),
        ("rsvp", command_rsvp, True, False),
    ):
        sub = commands.add_parser(name)
        sub.add_argument("--account", required=True)
        if needs_id:
            sub.add_argument("--id", required=True)
        if needs_fields:
            sub.add_argument("--fields", required=True)
        if name == "rsvp":
            sub.add_argument("--response", choices=RESPONSES, required=True)
        sub.set_defaults(run=run)
    return parser


def main():
    args = build_parser().parse_args()
    try:
        result = args.run(args)
    except (CalendarError, OSError, KeyError, ValueError) as error:
        message = f"{type(error).__name__}: {error}"
        append_log(f"{describe(args)} error {message}")
        print(message, file=sys.stderr)
        sys.exit(1)
    if args.command not in QUIET_WHEN_OK:
        append_log(f"{describe(args)} ok")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
