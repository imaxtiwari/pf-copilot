#!/usr/bin/env python3
"""Watchdog: re-trigger dropped /oc comments.

A trigger is dropped when an /oc comment is older than 10 minutes, has no
eyes reaction from the OpenCode bot, and no later bot comment exists.
Re-posts the same command once, marked as a watchdog retry, so it never loops.
Needs a PAT (WATCHDOG_PAT) because comments made with GITHUB_TOKEN do not
trigger other workflows. Without it, posts an alert for Ansh instead.
"""
import json, os, subprocess, sys
from datetime import datetime, timezone, timedelta

REPO = os.environ.get("GITHUB_REPOSITORY", "imaxtiwari/agent-lab")
PAT = os.environ.get("WATCHDOG_PAT", "")

def gh(args, token=None):
    env = dict(os.environ)
    if token:
        env["GH_TOKEN"] = token
    r = subprocess.run(["gh"] + args, capture_output=True, text=True, env=env)
    return r.stdout.strip()

def main():
    issues = json.loads(gh(["issue", "list", "--repo", REPO, "--state", "open",
                            "--json", "number", "--limit", "50"]) or "[]")
    now = datetime.now(timezone.utc)
    for issue in issues:
        n = issue["number"]
        comments = json.loads(gh(["api", f"repos/{REPO}/issues/{n}/comments",
                                  "--paginate"]) or "[]")
        for i, c in enumerate(comments):
            body = c["body"].strip()
            if not (body.startswith("/oc") or body.startswith("/opencode")):
                continue
            if "watchdog retry" in body:
                continue
            created = datetime.fromisoformat(c["created_at"].replace("Z", "+00:00"))
            if now - created < timedelta(minutes=10):
                continue
            eyes = c.get("reactions", {}).get("eyes", 0)
            later_bot = any(x["user"]["login"].endswith("[bot]")
                            for x in comments[i + 1:])
            already = any("watchdog retry" in x["body"] for x in comments[i + 1:])
            if eyes == 0 and not later_bot and not already:
                print(f"Issue #{n}: dropped trigger, re-posting")
                retry = body + "\n\n<!-- watchdog retry -->"
                if PAT:
                    gh(["issue", "comment", str(n), "--repo", REPO,
                        "--body", retry], token=PAT)
                else:
                    gh(["issue", "comment", str(n), "--repo", REPO, "--body",
                        f"Watchdog: the /oc trigger above looks dropped. "
                        f"@imaxtiwari please re-post it, or add the "
                        f"WATCHDOG_PAT secret for automatic retries."])
    print("Watchdog done")

if __name__ == "__main__":
    main()
