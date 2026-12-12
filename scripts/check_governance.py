#!/usr/bin/env python3
"""Verify governance files and the task protocol required by TASK-0.1 (Python stdlib only).

Exit code 0 when every governance requirement holds; 1 otherwise with actionable messages.
Run `python scripts/check_governance.py --self-test` to prove the checker rejects a broken tree.
"""
from pathlib import Path
import re
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]

GOVERNANCE_FILES = [
    "CLAUDE.md",
    ".cursorrules",
    "docs/RULES.md",
    "docs/TASKS.md",
    "docs/HANDOFF.md",
    "docs/START_HERE.md",
    "docs/setup/CLAUDE_WORKFLOW.md",
    "docs/DECISIONS/README.md",
]
STATUS_LEGEND = ["`[ ]` pending", "`[-]`", "`[x]`"]
ADR_NAME = re.compile(r"^ADR-\d{4}\.md$")
LEDGER_LINE = re.compile(r"^- \[([ x-])\] \*\*TASK-(\d+\.\d+)\*\*", re.M)


def check(root: Path) -> list[str]:
    errors: list[str] = []
    for name in GOVERNANCE_FILES:
        if not (root / name).is_file():
            errors.append(f"Missing governance file: {name} (restore it from git history or recreate per TASK-0.1)")
    rules = (root / "docs/RULES.md").read_text(encoding="utf-8") if (root / "docs/RULES.md").is_file() else ""
    if rules and "One atomic task per cycle" not in rules:
        errors.append("docs/RULES.md must define the one-task-at-a-time workflow ('One atomic task per cycle').")
    for token in STATUS_LEGEND:
        if rules and token not in rules:
            errors.append(f"docs/RULES.md status legend lacks {token}")
    claude = (root / "CLAUDE.md").read_text(encoding="utf-8") if (root / "CLAUDE.md").is_file() else ""
    for heading in ("Task Definition of Done", "Approval boundaries"):
        if claude and heading not in claude:
            errors.append(f"CLAUDE.md lacks section '{heading}' (acceptance evidence / change control)")
    workflow = root / "docs/setup/CLAUDE_WORKFLOW.md"
    if workflow.is_file() and "If blocked" not in workflow.read_text(encoding="utf-8"):
        errors.append("docs/setup/CLAUDE_WORKFLOW.md must describe blocker handling ('If blocked').")
    decisions = root / "docs/DECISIONS"
    adrs = sorted(p.name for p in decisions.glob("ADR-*.md")) if decisions.is_dir() else []
    if not adrs:
        errors.append("docs/DECISIONS contains no ADR-XXXX.md records")
    for name in adrs:
        if not ADR_NAME.match(name):
            errors.append(f"ADR file name must match ADR-XXXX.md: {name}")
        body = (decisions / name).read_text(encoding="utf-8")
        if "Status" not in body or "Decision" not in body:
            errors.append(f"{name}: ADR must state Status and Decision")
    ledger = root / "docs/TASKS.md"
    if ledger.is_file():
        text = ledger.read_text(encoding="utf-8")
        if not LEDGER_LINE.search(text):
            errors.append("docs/TASKS.md has no task status entries")
    return errors


def self_test() -> int:
    """Copy governance files to a temp tree, break it, and require the checker to fail."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp_root = Path(tmp)
        for name in GOVERNANCE_FILES:
            src = ROOT / name
            dst = tmp_root / name
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dst)
        for adr in (ROOT / "docs/DECISIONS").glob("ADR-*.md"):
            shutil.copyfile(adr, tmp_root / "docs/DECISIONS" / adr.name)
        if check(tmp_root):
            print("SELF-TEST FAIL: clean copy unexpectedly failed")
            return 1
        (tmp_root / ".cursorrules").unlink()
        broken = check(tmp_root)
        if not any(".cursorrules" in e for e in broken):
            print("SELF-TEST FAIL: missing .cursorrules was not detected")
            return 1
    print("SELF-TEST PASS: clean governance tree accepted, missing .cursorrules rejected.")
    return 0


def main() -> int:
    if "--self-test" in sys.argv:
        return self_test()
    errors = check(ROOT)
    if errors:
        print(f"FAIL: {len(errors)} governance issue(s)")
        for err in errors:
            print(" -", err)
        return 1
    print("PASS: governance files, status legend, workflow, change control and ADR records present.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
