#!/usr/bin/env python3
"""Question bank linter (TASK-5.6.4), Python stdlib only.

Checks the launch catalog beyond the per-file schema: size, duplicates, lesson,
skill and level coverage, protocol categories, hints that give the answer
away, difficulty matching the lesson level, and numeric tolerances.

Usage: python scripts/question_lint.py   (exit 1 with one line per problem)
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
MIN_QUESTIONS = 60
MIN_PER_LESSON = 2
MIN_PER_SKILL = 2
MIN_PER_CATEGORY = 10
CATEGORIES = ("calculation", "market_event", "risk_misconception")
LEVEL_DIFFICULTY = {1: "beginner", 2: "beginner", 3: "intermediate", 4: "intermediate", 5: "intermediate", 6: "advanced", 7: "advanced", 8: "advanced"}
WHOLE_UNITS = {"ticks", "units", "tick", "unit"}


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", text.lower())).strip()


def number_forms(value: float) -> set[str]:
    if float(value).is_integer():
        n = int(value)
        return {str(n), f"{n:,}"}
    return {repr(value), f"{value:g}"}


def lint(questions: list[dict[str, Any]], lessons: list[dict[str, Any]]) -> list[str]:
    problems: list[str] = []
    by_id = {q["id"]: q for q in questions}
    if len(questions) < MIN_QUESTIONS:
        problems.append(f"catalog: {len(questions)} questions, need at least {MIN_QUESTIONS}")

    prompts: dict[str, str] = {}
    for q in questions:
        key = normalize(q["prompt"])
        if key in prompts:
            problems.append(f"{q['id']}: same prompt as {prompts[key]}")
        prompts.setdefault(key, q["id"])

    listed: dict[str, list[str]] = {}
    for lesson in lessons:
        ids = lesson["checkQuestionIds"]
        if len(ids) < MIN_PER_LESSON:
            problems.append(f"{lesson['id']}: {len(ids)} check question(s), need at least {MIN_PER_LESSON}")
        for qid in ids:
            listed.setdefault(qid, []).append(lesson["id"])
    lesson_by_id = {lesson["id"]: lesson for lesson in lessons}
    for q in questions:
        owners = listed.get(q["id"], [])
        if owners != [q["lessonId"]]:
            problems.append(f"{q['id']}: must be listed by its own lesson {q['lessonId']} only, found {owners or 'none'}")
        lesson = lesson_by_id.get(q["lessonId"])
        if lesson is not None and LEVEL_DIFFICULTY[lesson["level"]] != q["difficulty"]:
            problems.append(f"{q['id']}: difficulty {q['difficulty']} does not match level {lesson['level']} ({LEVEL_DIFFICULTY[lesson['level']]})")

    skills: dict[str, int] = {}
    for lesson in lessons:
        for tag in lesson["skillTags"]:
            skills[tag] = skills.get(tag, 0) + len(lesson["checkQuestionIds"])
    for tag, count in sorted(skills.items()):
        if count < MIN_PER_SKILL:
            problems.append(f"skill {tag}: {count} question(s), need at least {MIN_PER_SKILL}")

    for level in sorted({lesson["level"] for lesson in lessons}):
        kinds = {by_id[qid]["assesses"] for lesson in lessons if lesson["level"] == level for qid in lesson["checkQuestionIds"] if qid in by_id}
        for kind in ("knowledge", "application"):
            if kind not in kinds:
                problems.append(f"level {level}: no {kind} question")

    for category in CATEGORIES:
        count = sum(1 for q in questions if category in q.get("categories", []))
        if count < MIN_PER_CATEGORY:
            problems.append(f"category {category}: {count} question(s), need at least {MIN_PER_CATEGORY}")

    for q in questions:
        hints = " ".join(q.get("hints", [])).lower()
        if q["type"] in ("single_select", "multi_select"):
            for option in q["options"]:
                if option["id"] in q["correctIds"] and len(option["text"]) >= 3 and option["text"].lower() in hints:
                    problems.append(f"{q['id']}: a hint contains the answer {json.dumps(option['text'])}")
        if q["type"] == "numeric":
            answer = q["answer"]
            for form in number_forms(answer["value"]):
                if re.search(rf"(?<![0-9.,]){re.escape(form)}(?![0-9])", hints):
                    problems.append(f"{q['id']}: a hint contains the answer {form}")
            value, tolerance = answer["value"], answer["tolerance"]
            if float(value).is_integer() and answer["unit"] in WHOLE_UNITS and tolerance != 0:
                problems.append(f"{q['id']}: a whole number of {answer['unit']} needs tolerance 0, found {tolerance}")
            if not float(value).is_integer() and not (0 < tolerance <= abs(value) * 0.25):
                problems.append(f"{q['id']}: a decimal answer needs a tolerance above 0 and at most 25% of the value, found {tolerance}")
    return problems


def load(directory: Path, prefix: str) -> list[dict[str, Any]]:
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(directory.glob(f"{prefix}-*.json"))]


def main() -> int:
    questions = load(ROOT / "content" / "questions", "question")
    lessons = load(ROOT / "content" / "lessons", "lesson")
    problems = lint(questions, lessons)
    if problems:
        print(f"FAIL: {len(problems)} question bank problem(s)")
        for p in problems:
            print(" -", p)
        return 1
    counts = {c: sum(1 for q in questions if c in q.get("categories", [])) for c in CATEGORIES}
    print(f"PASS: question bank lint: {len(questions)} questions, every lesson and skill covered, knowledge and application on every level, categories {counts}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
