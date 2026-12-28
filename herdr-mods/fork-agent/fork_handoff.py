import glob
import json
import os
import sys
import uuid

MAX_TOTAL_CHARS = 60000
MAX_TURN_CHARS = 4000
NOISE_PREFIXES = ("<", "# AGENTS.md", "Caveman mode", "[Request interrupted")
TEXT_BLOCK_TYPES = ("text", "input_text", "output_text")
ROLES = ("user", "assistant")
SESSION_GLOBS = {
    "claude-code": "~/.claude/projects/*/{id}.jsonl",
    "codex": "~/.codex/sessions/**/rollout-*-{id}.jsonl",
    "omp": "~/.omp/agent/sessions/*/*_{id}.jsonl",
}
APP_NAMES = {"claude-code": "Claude Code", "codex": "Codex", "omp": "OMP"}


def content_text(content):
    if isinstance(content, str):
        return content
    return "\n".join(
        block.get("text", "")
        for block in content
        if isinstance(block, dict) and block.get("type") in TEXT_BLOCK_TYPES
    )


def turn_of(app, entry):
    if app == "claude-code":
        if entry.get("type") not in ROLES or entry.get("isMeta"):
            return None
        message = entry.get("message", {})
        return message.get("role"), content_text(message.get("content", ""))
    if app == "codex":
        payload = entry.get("payload", {})
        if entry.get("type") != "response_item" or payload.get("type") != "message":
            return None
        return payload.get("role"), content_text(payload.get("content", []))
    if entry.get("type") != "message":
        return None
    message = entry.get("message", {})
    return message.get("role"), content_text(message.get("content", []))


def read_turns(app, lines):
    turns = []
    for line in lines:
        try:
            turn = turn_of(app, json.loads(line))
        except ValueError:
            continue
        if not turn or turn[0] not in ROLES:
            continue
        role, text = turn[0], turn[1].strip()
        if not text or text.startswith(NOISE_PREFIXES):
            continue
        turns.append((role, text[:MAX_TURN_CHARS]))
    return turns


def recent(turns):
    kept, total = [], 0
    for role, text in reversed(turns):
        total += len(text)
        if total > MAX_TOTAL_CHARS:
            break
        kept.append((role, text))
    return list(reversed(kept))


def render(app, session, turns):
    parts = [f"# Handoff from {APP_NAMES[app]} session {session}", ""]
    for role, text in recent(turns):
        parts += [f"## {role}", text, ""]
    return "\n".join(parts)


def find_session(app, session):
    pattern = os.path.expanduser(SESSION_GLOBS[app].format(id=session))
    matches = sorted(glob.glob(pattern, recursive=True), key=os.path.getmtime)
    if not matches:
        raise SystemExit(f"no {app} session file for {session}")
    return matches[-1]


def write_handoff(app, session, out_dir):
    with open(find_session(app, session), encoding="utf-8") as source:
        text = render(app, session, read_turns(app, source))
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, f"{app}-{session}.md")
    with open(path, "w", encoding="utf-8") as target:
        target.write(text)
    return path


def copy_omp_session(session):
    source = find_session("omp", session)
    new_id = str(uuid.uuid4())
    directory, name = os.path.split(source)
    stamp = name.split("_")[0]
    target = os.path.join(directory, f"{stamp}_{new_id}.jsonl")
    with (
        open(source, encoding="utf-8") as src,
        open(target, "w", encoding="utf-8") as dst,
    ):
        for line in src:
            entry = json.loads(line)
            if entry.get("type") == "session":
                entry["id"] = new_id
            dst.write(json.dumps(entry, ensure_ascii=False) + "\n")
    return new_id


def main(argv):
    command = argv[1]
    if command == "handoff":
        print(write_handoff(argv[2], argv[3], argv[4]))
    elif command == "omp-copy":
        print(copy_omp_session(argv[2]))
    else:
        raise SystemExit(f"unknown command {command}")


if __name__ == "__main__":
    main(sys.argv)
