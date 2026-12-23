import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import question_lint as ql  # noqa: E402

QUESTIONS = ql.load(ql.ROOT / "content" / "questions", "question")
LESSONS = ql.load(ql.ROOT / "content" / "lessons", "lesson")


def find(items, key):
    return next(i for i in items if i["id"] == key)


class QuestionLintTests(unittest.TestCase):
    def test_shipped_bank_passes(self):
        self.assertEqual(ql.lint(QUESTIONS, LESSONS), [])
        self.assertGreaterEqual(len(QUESTIONS), 60)

    def test_duplicate_prompt_and_small_bank(self):
        qs = copy.deepcopy(QUESTIONS)
        find(qs, "Q031")["prompt"] = find(qs, "Q030")["prompt"].upper() + "  "
        self.assertIn("Q031: same prompt as Q030", ql.lint(qs, LESSONS))
        self.assertIn("catalog: 59 questions, need at least 60", ql.lint(QUESTIONS[:59], LESSONS))

    def test_lesson_skill_and_level_coverage(self):
        lessons = copy.deepcopy(LESSONS)
        find(lessons, "L01")["checkQuestionIds"] = ["Q001"]
        problems = ql.lint(QUESTIONS, lessons)
        self.assertIn("L01: 1 check question(s), need at least 2", problems)
        self.assertIn('Q030: must be listed by its own lesson L01 only, found none', problems)
        qs = copy.deepcopy(QUESTIONS)
        for q in qs:
            if q["lessonId"] in ("L22", "L23", "L24"):
                q["assesses"] = "application"
        self.assertIn("level 8: no knowledge question", ql.lint(qs, LESSONS))

    def test_category_counts_and_difficulty(self):
        qs = copy.deepcopy(QUESTIONS)
        for q in qs:
            q["categories"] = [c for c in q.get("categories", []) if c != "market_event"]
        self.assertIn("category market_event: 0 question(s), need at least 10", ql.lint(qs, LESSONS))
        qs = copy.deepcopy(QUESTIONS)
        find(qs, "Q030")["difficulty"] = "advanced"
        self.assertIn("Q030: difficulty advanced does not match level 1 (beginner)", ql.lint(qs, LESSONS))

    def test_hints_that_give_the_answer_away(self):
        qs = copy.deepcopy(QUESTIONS)
        find(qs, "Q030")["hints"] = ["It is 10,000."]
        find(qs, "Q033")["hints"] = ["Think: 15 ticks."]
        problems = ql.lint(qs, LESSONS)
        self.assertIn("Q030: a hint contains the answer 10,000", problems)
        self.assertIn('Q033: a hint contains the answer "15 ticks"', problems)

    def test_numeric_tolerances(self):
        qs = copy.deepcopy(QUESTIONS)
        find(qs, "Q030")["answer"]["tolerance"] = 1
        find(qs, "Q026")["answer"]["tolerance"] = 0.2
        problems = ql.lint(qs, LESSONS)
        self.assertIn("Q030: a whole number of ticks needs tolerance 0, found 1", problems)
        self.assertIn("Q026: a decimal answer needs a tolerance above 0 and at most 25% of the value, found 0.2", problems)


if __name__ == "__main__":
    unittest.main()
