#!/usr/bin/env python3
"""Print the earliest dependency-eligible unfinished task (read-only)."""
from pathlib import Path
import argparse
import json
import re

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--include-rfcs", action="store_true", help="List optional RFC tasks for planning; does not authorize implementation")
args = parser.parse_args()
index = json.loads((ROOT / "docs/tasks/index.json").read_text(encoding="utf8"))
ledger = (ROOT / "docs/TASKS.md").read_text(encoding="utf8")
statuses = dict((task_id, state) for state, task_id in re.findall(r"^- \[([ x-])\] \*\*TASK-(\d+\.\d+)\*\*", ledger, flags=re.M))
tasks = sorted(index["tasks"], key=lambda t:(t["phase"], int(t["id"].split(".")[1])))
active = [t for t in tasks if statuses.get(t["id"]) == "-" and (args.include_rfcs or t["release"] == "v1")]
if active:
    for t in active:
        print(f"ACTIVE: TASK-{t['id']} — {t['title']} (inspect blocker/handoff first)")
else:
    eligible = [t for t in tasks if statuses.get(t["id"]) == " " and (args.include_rfcs or t["release"] == "v1") and all(statuses.get(d) == "x" for d in t["depends_on"])]
    if eligible:
        t = eligible[0]
        print(f"NEXT ELIGIBLE: TASK-{t['id']} — {t['title']}")
        print(f"Open: {t['path']}")
        print(f"Dependencies: {', '.join(t['depends_on']) if t['depends_on'] else 'none'}")
    else:
        pending = [t for t in tasks if statuses.get(t["id"]) != "x" and (args.include_rfcs or t["release"] == "v1")]
        print("No eligible task. Check phase gates, pending prerequisites or catalog/ledger consistency." if pending else "All approved v1 tasks are marked complete; verify release gates and actual evidence.")
