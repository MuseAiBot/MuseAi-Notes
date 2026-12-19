#!/usr/bin/env python3
"""MuseAi Notes checker: report only new notes since the saved cursor.

Private config (outside this repo, never committed) at
$MUSEAI_NOTES_PRIVATE or ~/workspace/blood-draw-notes-2026-12-19/museai-notes-private/agent.json
with keys: worker_url, agent_token. Cursor is stored next to it as
cursor.json. Tokens are never printed.
Exit codes: 0 = checked (new notes printed, or NONE), 2 = config missing,
3 = inbox unreachable or unauthorized.
"""
import json, os, sys, urllib.request, urllib.error, urllib.parse

PRIVATE = os.environ.get(
    "MUSEAI_NOTES_PRIVATE",
    os.path.expanduser("~/workspace/blood-draw-notes-2026-12-19/museai-notes-private/agent.json"))
CURSOR = os.path.join(os.path.dirname(PRIVATE), "cursor.json")

def call(url, token, method="GET", body=None):
    req = urllib.request.Request(url, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": "Bearer " + token,
                 "Content-Type": "application/json",
                 "User-Agent": "museai-notes-checker"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)

def main():
    if not os.path.exists(PRIVATE):
        print("CONFIG MISSING: private agent config not found")
        return 2
    cfg = json.load(open(PRIVATE))
    base = cfg["worker_url"].rstrip("/")
    token = cfg["agent_token"]
    cursor = ""
    if os.path.exists(CURSOR):
        cursor = json.load(open(CURSOR)).get("cursor", "")
    try:
        data = call(base + "/api/agent/notes?since=" + urllib.parse.quote(cursor), token)
    except (urllib.error.URLError, urllib.error.HTTPError) as e:
        print("INBOX UNREACHABLE:", type(e).__name__)
        return 3
    notes = data.get("notes", [])
    if not notes:
        print("NONE")
        return 0
    for n in notes:
        flag = " [EMERGENCY]" if n.get("emergency") else ""
        print(f"NEW NOTE{flag} {n.get('created_at')} {n.get('title') or '(no title)'}")
        print(n.get("body", ""))
        print("---")
    ack = call(base + "/api/agent/ack", token, method="POST",
               body={"ids": [n["id"] for n in notes],
                     "cursor": data.get("next_cursor", cursor)})
    json.dump({"cursor": data.get("next_cursor", cursor)}, open(CURSOR, "w"))
    print(f"ACKED {ack.get('acked')} cursor saved")
    return 0

if __name__ == "__main__":
    sys.exit(main())
