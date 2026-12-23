#!/usr/bin/env python3
"""Validate example contracts, academy content, golden fixtures and negative fixtures (Python stdlib only).

Usage:
  python scripts/verify_examples.py              # whole examples/ tree (CI / task gate)
  python scripts/verify_examples.py FILE [...]   # schema + semantic check of specific files

The validation logic lives in scripts/contract_validator.py; see
docs/DATA_CONTRACTS.md for the schema v1 and version compatibility policy.
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from contract_validator import (  # noqa: E402
    ROOT, check_fixture_files, check_negative_cases, kind_for, load_documents, validate_content_tree, validate_example_set,
)
import question_lint  # noqa: E402

EXAMPLES = ROOT / "examples"
CONTENT = ROOT / "content"


def fail(errors: list[str]) -> None:
    print(f"FAIL: {len(errors)} example issue(s)")
    for error in errors:
        print(" -", error)
    sys.exit(1)


def validate_given_files(args: list[str]) -> None:
    paths = [Path(a).resolve() for a in args]
    missing = [str(p) for p in paths if not p.is_file()]
    if missing:
        fail([f"file not found: {m}" for m in missing])
    contracts = [p for p in paths if kind_for(p) is not None]
    fixtures = [p for p in paths if kind_for(p) is None]
    _, errors = load_documents(contracts)
    errors += check_fixture_files(fixtures)
    if errors:
        fail(errors)
    print(f"PASS: {len(paths)} file(s) valid (schema and per-file checks; run without arguments for cross-file references).")


def main() -> None:
    if len(sys.argv) > 1:
        validate_given_files(sys.argv[1:])
        return
    documents, errors = validate_example_set(EXAMPLES)
    negative_count, negative_problems = check_negative_cases(EXAMPLES / "invalid")
    errors += negative_problems
    content, content_errors = validate_content_tree(CONTENT)
    errors += [f"content: {e}" for e in content_errors]
    if not content_errors:
        questions = question_lint.load(CONTENT / "questions", "question")
        errors += [f"question bank: {e}" for e in question_lint.lint(questions, question_lint.load(CONTENT / "lessons", "lesson"))]
    if errors:
        fail(errors)
    kinds = sorted({d.kind for d in documents})
    fixtures = len(list((EXAMPLES / "fixtures").glob("*.json")))
    print(f"PASS: {len(documents)} JSON contract examples ({', '.join(kinds)}) checked against local schemas.")
    print(f"PASS: example references, {fixtures} accounting/FIFO fixtures recomputed independently.")
    print(f"PASS: {len(content)} academy content files in content/ (course, glossary, lessons, questions) are valid and consistent.")
    print(f"PASS: question bank lint (scripts/question_lint.py): {len(questions)} questions with lesson, skill, level and category coverage.")
    print(f"PASS: {negative_count} tampered fixtures in examples/invalid fail with the expected message.")
    print("These examples do NOT constitute a running browser game or test its engine.")


if __name__ == "__main__":
    main()
