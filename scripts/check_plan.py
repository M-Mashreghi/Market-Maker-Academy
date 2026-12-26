#!/usr/bin/env python3
"""Validate a documentation-only Claude Code implementation plan (Python stdlib)."""
from pathlib import Path
from collections import Counter
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "docs/tasks/index.json"
LEDGER = ROOT / "docs/TASKS.md"
REQUIRED = [
    "README.md", "GETTING_STARTED.md", "CLAUDE.md", ".cursorrules",
    "docs/START_HERE.md", "docs/RULES.md", "docs/PRODUCT.md", "docs/ARCHITECTURE.md",
    "docs/ENGINE_FORMAL_SPEC.md", "docs/AGENT_AND_MARKET_MODELS.md", "docs/PLAYER_EXPERIENCE.md",
    "docs/GAME_DESIGN.md", "docs/CURRICULUM_BLUEPRINT.md", "docs/SCENARIO_BIBLE.md",
    "docs/ASSESSMENT_PROTOCOL.md", "docs/REPLAY_PROTOCOL.md", "docs/SECURITY_AND_PRIVACY.md",
    "docs/QUALITY_AND_SECURITY_GATES.md", "docs/RELEASE_GATES.md", "docs/ROADMAP.md",
    "docs/PHASES.md", "docs/PROJECT_PHASES_AND_TASKS.md", "docs/TASKS.md",
    "docs/HANDOFF.md", "docs/CONTINUE_PROMPT.md", "docs/AUTO_BUILD_PROMPT.md",
    "docs/ENGLISH_STYLE_GUIDE.md", "docs/PROJECT_UPGRADE_NOTES.md",
    "specs/schemas/scenario-v1.schema.json", "specs/schemas/lesson-v1.schema.json",
    "specs/schemas/question-v1.schema.json", "specs/schemas/run-manifest-v1.schema.json",
    "examples/scenario-S01.json", "examples/lesson-L01.json", "examples/question-Q001.json",
    "scripts/next_task.py", "scripts/verify_examples.py",
]
errors = []
for name in REQUIRED:
    if not (ROOT / name).is_file():
        errors.append(f"Missing required file: {name}")
try:
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    tasks = index["tasks"]
except (ValueError, KeyError, OSError) as exc:
    sys.exit(f"FAIL: cannot load catalog: {exc}")
ids = [task.get("id") for task in tasks]
by_id = {task["id"]: task for task in tasks}
if len(ids) != len(set(ids)):
    errors.append("Duplicate task id in catalog")
if len(tasks) != index.get("task_count"):
    errors.append("Task count mismatch")
if index.get("documentation_language") != "English":
    errors.append("Non-English catalog language")
if len(tasks) < 90:
    errors.append("Advanced plan unexpectedly reduced below 90 tasks")
# Files, release classification and dependency integrity.
for t in tasks:
    tid = t["id"]
    if not re.fullmatch(r"\d+\.\d+", tid):
        errors.append(f"Invalid task ID {tid}")
        continue
    if t["phase"] != int(tid.split(".")[0]):
        errors.append(f"{tid}: phase mismatch")
    if t.get("release") not in {"v1", "post-v1-rfc"}:
        errors.append(f"{tid}: invalid release class")
    if (t["phase"] <= 9 and t["release"] != "v1") or (t["phase"] >= 10 and t["release"] != "post-v1-rfc"):
        errors.append(f"{tid}: release-phase classification mismatch")
    f = ROOT / t["path"]
    if not f.is_file():
        errors.append(f"{tid}: missing task spec")
        continue
    body = f.read_text(encoding="utf-8")
    if not body.startswith(f"# TASK-{tid} —"):
        errors.append(f"{tid}: wrong task header")
    if "## 3. Concrete subtasks" not in body or "## 8. Completion checkpoint" not in body:
        errors.append(f"{tid}: missing task checklist/checkpoint")
    if len(re.findall(r"^- \[[ x-]\]", body, flags=re.M)) < 4:
        errors.append(f"{tid}: too few actionable checklist items")
    for dep in t.get("depends_on", []):
        if dep not in by_id:
            errors.append(f"{tid}: unknown dependency {dep}")
        if dep == tid:
            errors.append(f"{tid}: self-dependency")
# DAG test.
state = {}
def visit(tid):
    if state.get(tid) == 1:
        errors.append(f"Dependency cycle at {tid}")
        return
    if state.get(tid) == 2:
        return
    state[tid] = 1
    for dep in by_id[tid].get("depends_on", []):
        if dep in by_id:
            visit(dep)
    state[tid] = 2
for tid in by_id:
    visit(tid)
ledger = LEDGER.read_text(encoding="utf-8") if LEDGER.exists() else ""
lines = re.findall(r"^- \[([ x-])\] \*\*TASK-(\d+\.\d+)\*\*", ledger, flags=re.M)
counts = Counter(tid for _, tid in lines)
for tid in ids:
    if counts[tid] != 1:
        errors.append(f"TASK-{tid} occurs {counts[tid]} times in status ledger")
for _, tid in lines:
    if tid not in by_id:
        errors.append(f"Unknown ledger ID: {tid}")
completed = {tid for status, tid in lines if status == "x"}
for tid in completed:
    for dep in by_id[tid]["depends_on"]:
        if dep not in completed:
            errors.append(f"Completed task {tid} has unverified prerequisite {dep}")
# Check internal Markdown links and non-English scripts/names for maintained files.
md_link = re.compile(r"(?<!!)\[[^\]]+\]\(([^)]+)\)")
arabic_script = re.compile(r"[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]")
excluded_dirs = {"node_modules", ".git", "dist", "dist-pages", "coverage", "test-results", "playwright-report", ".vitest", ".tmp"}
text_suffixes = {".md", ".json", ".py", ".ts", ".tsx", ".js", ".jsx", ".yml", ".yaml", ".css", ".html", ".cursorrules", ".txt"}
for f in ROOT.rglob("*"):
    rel = f.relative_to(ROOT)
    if any(part in excluded_dirs for part in rel.parts):
        continue
    if not all(ord(c) < 128 for c in rel.as_posix()):
        errors.append(f"Non-English/non-ASCII filename: {rel}")
    if not f.is_file() or (f.suffix not in text_suffixes and f.name != ".cursorrules"):
        continue
    try:
        body = f.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        errors.append(f"Non-UTF8 text file: {rel}")
        continue
    if arabic_script.search(body):
        errors.append(f"Arabic/Persian script found in English-only source: {rel}")
    if f.suffix == ".md":
        for link in md_link.findall(body):
            target = link.split("#", 1)[0].split("?", 1)[0]
            if not target or "://" in target or target.startswith(("mailto:", "data:")):
                continue
            if "%20" in target:
                target = target.replace("%20", " ")
            if not (f.parent / target).exists():
                errors.append(f"Broken relative link: {rel} -> {link}")
# Known possible stale references, including former non-English task.
for f in ROOT.rglob("*.md"):
    b = f.read_text(encoding="utf-8")
    if "0/70 tasks" in b or "70 standalone" in b or "70 individual" in b:
        errors.append(f"Stale initial task count in {f.relative_to(ROOT)}")
if errors:
    print(f"FAIL: {len(errors)} plan issue(s)")
    for err in errors[:150]:
        print(" -", err)
    sys.exit(1)
print(f"PASS: {len(tasks)} atomic tasks across {len(set(t['phase'] for t in tasks))} phases, all dependencies acyclic.")
print(f"PASS: one ledger entry per task, valid links and English-only filenames/scripts.")
print(f"Plan progress: {len(completed)}/{len(tasks)} verified tasks. This verifies the blueprint, NOT a running application.")
