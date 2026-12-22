"""Independent check of the worked examples in content/lessons (TASK-3.7.2).

This recomputes lesson numbers without the app's TypeScript code: its own
price-time FIFO book, exact fractions and plain formulas. Examples quoted
from engine runs (L15, L16, L19, L23, L24) are re-run against the engine by
src/content/curriculum.test.ts instead.
"""
from __future__ import annotations

import json
import math
import unittest
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def text(lesson_id: str) -> str:
    data = json.loads((ROOT / "content" / "lessons" / f"lesson-{lesson_id}.json").read_text(encoding="utf-8"))
    return "\n".join(b["text"] for b in data["blocks"])


def answer(qid: str) -> str:
    q = json.loads((ROOT / "content" / "questions" / f"question-{qid}.json").read_text(encoding="utf-8"))
    return next(o["text"] for o in q["options"] if o["id"] in q["correctIds"])


def fmt(v) -> str:
    v = Fraction(v)
    if v.denominator == 1:
        return f"{v.numerator:,}"
    return f"{float(v):,.3f}".rstrip("0")


ASKS = [(10_002, [("A", 3)]), (10_003, [("B", 4)]), (10_005, [("C", 5)])]
BIDS = [(9_998, [("D", 3)]), (9_997, [("E", 4)]), (9_995, [("F", 5)])]


def match(levels, qty, limit=None, better=lambda p, lim: p <= lim):
    """Walk price levels best first and each queue in arrival order."""
    fills, left = [], qty
    for price, queue in levels:
        if left == 0 or (limit is not None and not better(price, limit)):
            break
        for owner, size in queue:
            take = min(size, left)
            if take:
                fills.append((owner, price, take))
                left -= take
    return fills, left


class CurriculumMath(unittest.TestCase):
    def test_l01_l02_spread_and_mid(self):
        self.assertIn(f"**{10_005 - 9_995} ticks**", text("L01"))
        self.assertIn(f"**{fmt(Fraction(9_995 + 10_005, 2))} ticks**", text("L01"))
        buy, _ = match(ASKS, 1)
        sell, _ = match(BIDS, 1)
        self.assertIn(f"pays **{fmt(buy[0][1])}**", text("L02"))
        self.assertIn(f"receiving **{fmt(sell[0][1])}**", text("L02"))
        self.assertEqual(answer("Q002"), f"{fmt(buy[0][1])} ticks")

    def test_l03_walking_the_book(self):
        fills, _ = match(ASKS, 8)
        total = sum(p * q for _, p, q in fills)
        self.assertEqual([(p, q) for _, p, q in fills], [(10_002, 3), (10_003, 4), (10_005, 1)])
        self.assertIn(f"Total {fmt(total)} ticks for 8 units, an average of **{fmt(Fraction(total, 8))}**", text("L03"))
        self.assertEqual(answer("Q007"), f"{fmt(Fraction(total, 8))} ticks")

    def test_l04_l05_expected_values(self):
        die = range(1, 7)
        ev = lambda pay, faces=die: Fraction(sum(pay(f) for f in faces), len(list(faces)))
        self.assertIn(f"= **{fmt(ev(lambda f: 10 * f))} ticks**", text("L04"))
        self.assertIn(f"= **{fmt(ev(lambda f: 60 if f == 6 else 0))} ticks**", text("L04"))
        even = [2, 4, 6]
        self.assertIn(f"= **{fmt(ev(lambda f: 60 if f == 6 else 0, even))} ticks**", text("L05"))
        self.assertIn(f"= **{fmt(ev(lambda f: f, even))}**", text("L05"))
        self.assertEqual(answer("Q005"), f"{fmt(ev(lambda f: 60 if f == 6 else 0, even))} ticks")

    def test_l10_l12_limit_orders(self):
        fills, left = match(ASKS, 8, limit=10_003)
        self.assertEqual((sum(q for *_, q in fills), left), (7, 1))
        self.assertEqual(answer("Q011"), f"{left} unit")
        fills, left = match(ASKS, 5, limit=10_002)
        self.assertEqual((sum(q for *_, q in fills), left), (3, 2))
        self.assertIn(f"**{3} units** trade at 10,002", text("L12"))
        self.assertEqual(answer("Q013"), "Long 3 units")

    def test_l11_l18_queue(self):
        queue = [(10_002, [("A", 2), ("You", 2), ("B", 3)]), (10_003, [("C", 4)])]
        fills, _ = match(queue, 3)
        mine = sum(q for o, _, q in fills if o == "You")
        self.assertIn(f"The last **{mine} unit** comes from you", text("L11"))
        self.assertEqual(answer("Q012"), f"{mine} unit")
        fills, _ = match(queue, 2)
        self.assertEqual([o for o, *_ in fills], ["A"])
        fills, _ = match(queue, 8)
        self.assertEqual(fills[-1], ("C", 10_003, 1))

    def test_l13_to_l17_accounting_and_risk(self):
        cash = -2 * 9_998 + 10_002
        self.assertIn(f"= **{fmt(cash)} ticks**", text("L13"))
        self.assertIn(f"= **+{cash + 10_000} ticks**", text("L13"))
        path = [0, 12, 20, 5, 9]
        drawdown = max(max(path[: i + 1]) - v for i, v in enumerate(path))
        self.assertIn(f"= **{drawdown} ticks**", text("L14"))
        self.assertIn(f"= **{-(10_058 - 10_002) * 2} ticks**", text("L15"))
        moves = lambda p: Fraction(sum(abs(b - a) for a, b in zip(p, p[1:])), len(p) - 1)
        self.assertIn(f"= **{fmt(moves([10_000, 10_001, 9_999, 10_000, 10_002]))} ticks**", text("L17"))
        self.assertIn(f"= **{fmt(moves([10_000, 10_004, 9_998, 10_006, 9_996]))} ticks**", text("L17"))

    def test_l07_l08_l09_l19_l20_quotes(self):
        self.assertIn(f"= **{10_002 - 9_998} ticks**", text("L07"))
        self.assertIn(f"= **{5 * 8} ticks**", text("L08"))
        self.assertIn(f"= **{fmt(Fraction(9_996 + 10_000, 2))}**", text("L09"))
        self.assertIn("quote **9,996 to 10,000**", text("L19"))
        r = lambda q, risk: Fraction(10_000) - q * Fraction(risk)
        self.assertIn(f"= **{fmt(r(4, '0.5'))}**", text("L20"))
        self.assertIn(f"= **{fmt(r(4, '0.25'))}**", text("L20"))

    def test_l21_model_width(self):
        gamma, k, var_time = 0.1, 1.5, 10
        risk = gamma * var_time
        competition = (2 / gamma) * math.log(1 + gamma / k)
        self.assertIn(f"about **{competition:.2f} ticks**", text("L21"))
        self.assertIn(f"about **{risk + competition:.2f} ticks**", text("L21"))

    def test_l24_summary_statistics(self):
        results = [8, 8, 8, -112, -17]
        self.assertIn(f"= **{fmt(Fraction(sum(results), len(results)))} ticks**", text("L24"))
        self.assertIn(f"Worst case: **{min(results)} ticks**", text("L24"))
        self.assertEqual(answer("Q025"), f"{fmt(Fraction(sum(results), 5))} ticks")


class AuditMatrix(unittest.TestCase):
    def test_audit_document_matches_content(self):
        import sys
        sys.path.insert(0, str(ROOT / "scripts"))
        import curriculum_matrix

        self.assertEqual(curriculum_matrix.documented(), curriculum_matrix.matrix())
        self.assertEqual(sorted(curriculum_matrix.INTENDED), [f"L{i:02d}" for i in range(1, 25)])


if __name__ == "__main__":
    unittest.main()
