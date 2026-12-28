#!/usr/bin/env python3
import glob
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from threading import Timer

from quota_cache import cached_quota

REFRESH_SECONDS = 30
BAR_WIDTH = 20
WARN_PERCENT = 70
CRIT_PERCENT = 90
CODEX_TAIL_BYTES = 400_000
CODEX_APP_SERVER_COMMAND = ["codex", "app-server"]
CODEX_APP_SERVER_TIMEOUT_SECONDS = 10
CODEX_INITIALIZE_ID = 1
CODEX_RATE_LIMITS_ID = 2
CODEX_CLIENT_INFO = {"name": "herdr-quota", "version": "1"}
MINUTES_PER_HOUR = 60
CODEX_SESSIONS_GLOB = os.path.expanduser("~/.codex/sessions/*/*/*/rollout-*.jsonl")
CLAUDE_USAGE_GLOB = os.path.expanduser("~/.openrig/state/provider-usage/*.json")
RESET = "\033[0m"
GREEN, YELLOW, RED, DIM = "\033[32m", "\033[33m", "\033[31m", "\033[2m"
CLEAR = "\033[H\033[J"


def color_for(percent):
    if percent >= CRIT_PERCENT:
        return RED
    return YELLOW if percent >= WARN_PERCENT else GREEN


def bar(percent):
    filled = round(min(percent, 100) / 100 * BAR_WIDTH)
    return f"{color_for(percent)}{'█' * filled}{'░' * (BAR_WIDTH - filled)}{RESET} {percent:5.1f}%"


def until(reset_epoch):
    seconds = int(reset_epoch - time.time())
    if seconds <= 0:
        return "reset"
    hours, rest = divmod(seconds, 3600)
    days, hours = divmod(hours, 24)
    prefix = f"{days}d " if days else ""
    return f"{prefix}{hours}h{rest // 60:02d}m"


def iso_epoch(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp()


def claude_windows():
    newest = None
    for path in glob.glob(CLAUDE_USAGE_GLOB):
        try:
            data = json.load(open(path))
        except (OSError, ValueError):
            continue
        if "rateLimits" in data and (newest is None or data["asOf"] > newest["asOf"]):
            newest = data
    if newest is None:
        return [], None
    windows = [
        (name, limit["usedPercent"], iso_epoch(limit["resetsAt"]))
        for name, limit in newest["rateLimits"].items()
    ]
    return windows, iso_epoch(newest["asOf"])


def rpc_message(message_id, method, params=None):
    message = {"jsonrpc": "2.0", "id": message_id, "method": method}
    if params is not None:
        message["params"] = params
    return json.dumps(message) + "\n"


def codex_windows_from_rate_limits(rate_limits):
    return [
        (
            f"{limit['windowDurationMins'] // MINUTES_PER_HOUR}h window",
            limit["usedPercent"],
            limit["resetsAt"],
        )
        for limit in (rate_limits.get("primary"), rate_limits.get("secondary"))
        if limit
    ]


def codex_live_windows():
    try:
        server = subprocess.Popen(
            CODEX_APP_SERVER_COMMAND,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
        )
    except OSError:
        return [], None
    deadline = Timer(CODEX_APP_SERVER_TIMEOUT_SECONDS, server.kill)
    deadline.start()
    try:
        server.stdin.write(
            rpc_message(
                CODEX_INITIALIZE_ID, "initialize", {"clientInfo": CODEX_CLIENT_INFO}
            )
        )
        server.stdin.write(
            json.dumps({"jsonrpc": "2.0", "method": "initialized"}) + "\n"
        )
        server.stdin.write(rpc_message(CODEX_RATE_LIMITS_ID, "account/rateLimits/read"))
        server.stdin.flush()
        for line in server.stdout:
            message = json.loads(line)
            if message.get("id") == CODEX_RATE_LIMITS_ID:
                windows = codex_windows_from_rate_limits(
                    message["result"]["rateLimits"]
                )
                return windows, time.time()
    except (OSError, ValueError, KeyError):
        pass
    finally:
        deadline.cancel()
        server.kill()
        server.wait()
        server.stdout.close()
        server.stdin.close()
    return [], None


def codex_windows():
    windows, as_of = codex_live_windows()
    return (windows, as_of) if windows else codex_logged_windows()


def codex_logged_windows():
    files = sorted(glob.glob(CODEX_SESSIONS_GLOB), key=os.path.getmtime, reverse=True)
    for path in files[:5]:
        with open(path, "rb") as handle:
            handle.seek(0, os.SEEK_END)
            handle.seek(max(0, handle.tell() - CODEX_TAIL_BYTES))
            lines = handle.read().decode("utf-8", "ignore").splitlines()
        for line in reversed(lines):
            if '"rate_limits"' not in line:
                continue
            try:
                event = json.loads(line)
                limits = event["payload"]["rate_limits"]
            except (ValueError, KeyError):
                continue
            windows = [
                (
                    f"{limit['window_minutes'] // 60}h window",
                    limit["used_percent"],
                    limit["resets_at"],
                )
                for limit in (limits.get("primary"), limits.get("secondary"))
                if limit
            ]
            stamp = datetime.fromisoformat(
                event["timestamp"].replace("Z", "+00:00")
            ).timestamp()
            return windows, stamp
    return [], None


def section(title, windows, as_of):
    lines = [f"\033[1m{title}{RESET}"]
    if not windows:
        return lines + [f"  {DIM}no data{RESET}", ""]
    for name, percent, reset_epoch in windows:
        lines.append(
            f"  {name:<10} {bar(percent)}  {DIM}resets in {until(reset_epoch)}{RESET}"
        )
    age = int(time.time() - as_of) // 60
    lines.append(f"  {DIM}updated {age}m ago{RESET}")
    return lines + [""]


def render():
    lines = section("Claude", *claude_windows()) + section("Codex", *codex_windows())
    stamp = datetime.now(timezone.utc).astimezone().strftime("%H:%M:%S")
    return (
        CLEAR + "\n".join(lines) + f"{DIM}{stamp} · every {REFRESH_SECONDS}s{RESET}\n"
    )


def as_json():
    def pack(windows, as_of):
        return {
            "as_of": as_of,
            "windows": [
                {"name": name, "percent": percent, "resets_at": reset_epoch}
                for name, percent, reset_epoch in windows
            ],
        }

    return json.dumps(
        {"claude": pack(*claude_windows()), "codex": pack(*codex_windows())}
    )


def main():
    if "--json" in sys.argv:
        sys.stdout.write(cached_quota(as_json, REFRESH_SECONDS))
        return
    if "--once" in sys.argv:
        sys.stdout.write(render())
        return
    while True:
        sys.stdout.write(render())
        sys.stdout.flush()
        time.sleep(REFRESH_SECONDS)


if __name__ == "__main__":
    main()
