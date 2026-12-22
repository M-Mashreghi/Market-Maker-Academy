"""Lesson coverage matrix for L01-L24 (TASK-3.7.1, 3.7.3, 3.7.6).

Prints the matrix as Markdown from the shipped files in content/, or with
--check compares it with the copy in docs/CURRICULUM_AUDIT.md and exits 1 if
they differ, so the audit document cannot drift from the content.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
DOC = ROOT / "docs" / "CURRICULUM_AUDIT.md"
BEGIN, END = "<!-- matrix:begin -->", "<!-- matrix:end -->"

# The scenario each lesson is meant to practise in, from docs/SCENARIO_BIBLE.md.
INTENDED = {
    "L01": "S01", "L02": "S01", "L03": "S06", "L04": "S02", "L05": "S04", "L06": "S04",
    "L07": "S02", "L08": "S03", "L09": "S03", "L10": "S01", "L11": "S07", "L12": "S01",
    "L13": "S03", "L14": "S09", "L15": "S04", "L16": "S05", "L17": "S09", "L18": "S07",
    "L19": "S03", "L20": "S09", "L21": "S04", "L22": "S10", "L23": "S10", "L24": "S10",
}


def load(kind: str) -> list[dict]:
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted((CONTENT / kind).glob("*.json"))]


def matrix() -> str:
    course = json.loads(next(CONTENT.glob("course-*.json")).read_text(encoding="utf-8"))
    lessons = {l["id"]: l for l in load("lessons")}
    rows = [
        "| Lesson | Level | Title | Objectives | Skills | Labs | Check questions | Prerequisites | Practice scenario | Intended scenario | Review status |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for level in course["levels"]:
        for lid in level["lessonIds"]:
            l = lessons[lid]
            labs = ", ".join(b["lab"] for b in l["blocks"] if b["kind"] == "lab")
            practice = l["practice"]["scenarioId"]
            intended = INTENDED.get(lid, "-")
            note = "" if practice == intended else " (stand-in until Phase 4)"
            rows.append(
                f"| {lid} | {l['level']} | {l['title']} | {len(l['learningObjectives'])} | {', '.join(l['skillTags'])} | {labs} | "
                f"{', '.join(l['checkQuestionIds'])} | {', '.join(l['prerequisites']) or 'none'} | {practice}{note} | {intended} | `{l['reviewStatus']}` |"
            )
    return "\n".join(rows) + "\n"


def documented() -> str:
    text = DOC.read_text(encoding="utf-8")
    return text[text.index(BEGIN) + len(BEGIN) : text.index(END)].strip("\n") + "\n"


def main(argv: list[str]) -> int:
    if "--check" in argv:
        if documented() != matrix():
            print("FAIL: docs/CURRICULUM_AUDIT.md matrix differs from content/; run python scripts/curriculum_matrix.py and paste it.")
            return 1
        print(f"PASS: curriculum matrix in docs/CURRICULUM_AUDIT.md matches {len(load('lessons'))} lessons in content/.")
        return 0
    sys.stdout.write(matrix())
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
