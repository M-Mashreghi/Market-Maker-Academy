"""Unit tests for scripts/contract_validator.py. Run: python -m unittest discover -s scripts/tests -v"""
import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import contract_validator as cv  # noqa: E402

EXAMPLES = cv.ROOT / "examples"


def example(name):
    return json.loads((EXAMPLES / name).read_text(encoding="utf-8"))


class StrictJsonTests(unittest.TestCase):
    def test_rejects_duplicate_keys(self):
        with self.assertRaisesRegex(cv.DataError, 'duplicate key "a"'):
            cv.load_strict_json_text('{"a": 1, "a": 2}')

    def test_rejects_nan_and_infinity(self):
        for text in ('{"a": NaN}', '{"a": Infinity}', '{"a": -Infinity}'):
            with self.assertRaisesRegex(cv.DataError, "not valid JSON data"):
                cv.load_strict_json_text(text)

    def test_rejects_excessive_depth_and_size(self):
        with self.assertRaisesRegex(cv.DataError, "nesting deeper"):
            cv.load_strict_json_text("[" * 40 + "]" * 40)
        with self.assertRaisesRegex(cv.DataError, "larger than"):
            cv.load_strict_json_text('"' + "x" * (cv.MAX_FILE_BYTES + 1) + '"')

    def test_reports_parse_position(self):
        with self.assertRaisesRegex(cv.DataError, "line 1, column"):
            cv.load_strict_json_text('{"a": }')


class SchemaKeywordTests(unittest.TestCase):
    def test_fails_closed_on_unsupported_keyword(self):
        with self.assertRaisesRegex(cv.SchemaError, 'unsupported schema keyword "oneOf"'):
            cv.check_schema({"type": "object", "oneOf": []})
        with self.assertRaisesRegex(cv.SchemaError, "additionalProperties: false"):
            cv.check_schema({"type": "object", "additionalProperties": {"type": "string"}})
        with self.assertRaisesRegex(cv.SchemaError, "must be anchored"):
            cv.check_schema({"type": "string", "pattern": "S[0-9]+"})
        with self.assertRaisesRegex(cv.SchemaError, 'unsupported type "null"'):
            cv.check_schema({"type": "null"})
        # "number" is supported since question v2 (TASK-5.1) and rejects non-finite values.
        cv.check_schema({"type": "number"})
        self.assertEqual(cv.validate(0.4, {"type": "number", "minimum": 0}), [])
        self.assertEqual(cv.validate(True, {"type": "number"}), ["$: expected a finite number, found boolean true"])
        self.assertEqual(cv.validate(-1, {"type": "number", "minimum": 0}), ["$: expected number >= 0, found -1"])

    def test_all_repository_schemas_use_only_supported_keywords(self):
        for kind, versions in cv.SCHEMA_REGISTRY.items():
            for version in versions:
                cv.load_schema(kind, version)  # raises SchemaError otherwise

    def test_integer_rules(self):
        schema = {"type": "integer", "minimum": 1, "maximum": 10}
        self.assertEqual(cv.validate(5, schema), [])
        self.assertEqual(cv.validate(True, schema), ["$: expected integer, found boolean true"])
        self.assertEqual(cv.validate(5.0, schema), ["$: expected integer, found number 5.0"])
        self.assertEqual(cv.validate(0, schema), ["$: expected integer >= 1, found 0"])
        self.assertEqual(cv.validate(11, schema), ["$: expected integer <= 10, found 11"])
        self.assertIn("safe range", cv.validate(2**53, {"type": "integer"})[0])

    def test_const_is_type_strict(self):
        self.assertEqual(cv.validate(True, {"const": 1}), ["$: expected integer 1, found boolean true"])

    def test_string_array_object_rules(self):
        self.assertIn("does not match pattern", cv.validate("S1", {"type": "string", "pattern": "^S[0-9]{2}$"})[0])
        self.assertIn("does not match pattern", cv.validate("S01\n", {"type": "string", "pattern": "^S[0-9]{2}$"})[0])
        self.assertEqual(cv.validate("S01", {"type": "string", "pattern": "^S[0-9]{2}$"}), [])
        self.assertIn("at most 2 character", cv.validate("abc", {"type": "string", "maxLength": 2})[0])
        self.assertIn("at least 1 item", cv.validate([], {"type": "array", "minItems": 1})[0])
        obj = {"type": "object", "required": ["a"], "properties": {"a": {"type": "string"}}, "additionalProperties": False}
        self.assertEqual(cv.validate({"b": 1}, obj), [
            '$: missing required property "a"',
            '$: unexpected property "b"; allowed: a',
        ])
        self.assertEqual(cv.validate({"a": 1}, obj), ["$.a: expected string, found integer 1"])


class ContractTests(unittest.TestCase):
    def test_all_examples_are_valid(self):
        documents, errors = cv.validate_example_set(EXAMPLES)
        self.assertEqual(errors, [])
        self.assertEqual({d.kind for d in documents}, set(cv.SCHEMA_REGISTRY) - {"course", "glossary"})

    def test_academy_content_is_valid(self):
        documents, errors = cv.validate_content_tree(cv.ROOT / "content")
        self.assertEqual(errors, [])
        self.assertEqual({d.kind for d in documents}, {"course", "glossary", "lesson", "question", "scenario"})

    def test_version_dispatch(self):
        scenario = example("scenario-S01.json")
        for bad, fragment in ((3, "unsupported scenario schema version 3; supported: [1, 2]"),
                              ("1", "required integer"), (None, "required integer")):
            value = dict(scenario, schemaVersion=bad)
            self.assertIn(fragment, cv.validate_contract(value, "scenario")[0])

    def test_scenario_semantics(self):
        s = example("scenario-S01.json")
        s["portfolio"]["initialInventory"] = 26
        self.assertIn("exceeds maxAbsInventory 25", cv.validate_contract(s, "scenario")[0])

    def test_question_semantics(self):
        q = example("question-Q001.json")
        q["correctIds"] = ["A", "B"]
        self.assertIn("single_select needs exactly 1", cv.validate_contract(q, "question")[0])
        q = example("question-Q001.json")
        q["options"][1]["id"] = "A"
        self.assertTrue(any("option ids must be unique" in e for e in cv.validate_contract(q, "question")))

    def test_run_manifest_semantics(self):
        r = example("run-manifest-example.json")
        r["actionLog"].append({"seq": 1, "virtualTimestamp": 0, "kind": "advance"})
        r["actionLog"][0]["virtualTimestamp"] = 5
        self.assertIn("goes back in time", cv.validate_contract(r, "run-manifest")[0])

    def test_cross_references(self):
        docs, _ = cv.load_documents(sorted(p for p in EXAMPLES.glob("*.json")))
        self.assertEqual(cv.check_references(docs), [])
        lesson = next(d for d in docs if d.kind == "lesson")
        broken = copy.deepcopy(lesson.value)
        broken["exercise"]["scenarioId"] = "S09"
        broken["checkQuestionIds"] = ["Q999"]
        docs = [d for d in docs if d.kind != "lesson"] + [cv.Document(lesson.path, "lesson", broken)]
        errors = cv.check_references(docs)
        self.assertTrue(any("S09 does not match any scenario" in e for e in errors))
        self.assertTrue(any("missing question Q999" in e for e in errors))

    def test_unknown_file_kind(self):
        _, errors = cv.load_documents([EXAMPLES / "fixtures" / "fifo-golden.json"])
        self.assertIn("unknown contract kind", errors[0])


class FixtureRecomputationTests(unittest.TestCase):
    def test_accounting_golden_values(self):
        fixture = example("fixtures/accounting-golden.json")
        self.assertEqual(cv.recompute_accounting(fixture), fixture["expected"])
        fixture = example("fixtures/accounting-fees-short.json")
        self.assertEqual(cv.recompute_accounting(fixture), {
            "cashMinor": 520330, "inventory": -1, "equityMinor": 510430, "pnlMinor": 430})

    def test_accounting_rejects_bad_input(self):
        fixture = example("fixtures/accounting-golden.json")
        fixture["fills"][0]["side"] = "hold"
        with self.assertRaisesRegex(ValueError, r'\$\.fills\[0\]\.side'):
            cv.recompute_accounting(fixture)
        fixture = example("fixtures/accounting-golden.json")
        fixture["fills"][0]["quantity"] = 1.5
        with self.assertRaisesRegex(ValueError, r"\$\.fills\[0\]\.quantity: expected integer"):
            cv.recompute_accounting(fixture)

    def test_fifo_sell_and_limit_buy(self):
        for name in ("fixtures/fifo-golden.json", "fixtures/fifo-limit-buy.json"):
            fixture = example(name)
            self.assertEqual(cv.recompute_fifo(fixture), (fixture["expectedFills"], fixture["expectedRemaining"]))

    def test_fifo_limit_that_does_not_cross_fills_nothing(self):
        fixture = example("fixtures/fifo-limit-buy.json")
        fixture["incoming"]["limitTicks"] = 10000
        fills, remaining = cv.recompute_fifo(fixture)
        self.assertEqual(fills, [])
        self.assertEqual(len(remaining), 4)

    def test_fifo_rejects_duplicate_arrival_seq(self):
        fixture = example("fixtures/fifo-golden.json")
        fixture["book"][1]["arrivalSeq"] = 1
        with self.assertRaisesRegex(ValueError, "arrivalSeq values must be unique"):
            cv.recompute_fifo(fixture)


class LessonV2Tests(unittest.TestCase):
    def lesson(self):
        return json.loads((cv.ROOT / "content" / "lessons" / "lesson-L01.json").read_text(encoding="utf-8"))

    def test_markup_rejects_html_links_and_broken_terms(self):
        self.assertEqual(cv.markup_problems("A **bold** [[spread]] and [[bid|your bid]]."), [])
        self.assertIn("contains an HTML tag; lesson text is plain markup only", cv.markup_problems("x <script>y"))
        self.assertIn("contains a link; lessons may not link outside the app", cv.markup_problems("see https://example.com"))
        self.assertIn("has a malformed [[term]] link", cv.markup_problems("a [[Spread]] b"))
        self.assertEqual(cv.markup_problems("bid < ask"), [])

    def test_block_fields_and_lab_parameters(self):
        lesson = self.lesson()
        lesson["blocks"][4]["params"]["seed"] = "abc"
        self.assertIn('$.blocks[4].params: the quote_spread lab does not use "seed"', cv.validate_contract(lesson, "lesson"))
        lesson = self.lesson()
        lesson["blocks"] = [b for b in lesson["blocks"] if b["kind"] != "lab"]
        self.assertIn("$.blocks: a lesson needs at least one lab block (an interactive example)", cv.validate_contract(lesson, "lesson"))
        lesson = self.lesson()
        lesson["prerequisites"] = ["L01"]
        self.assertIn("$.prerequisites: a lesson cannot require itself", cv.validate_contract(lesson, "lesson"))

    def test_order_trace_book_and_limit_parameters(self):
        lesson = self.lesson()
        lesson["blocks"][4] = {"kind": "lab", "lab": "order_trace", "params": {"size": 3, "book": "queue", "limitTicks": 10003}, "text": "Trace it."}
        self.assertEqual(cv.validate_contract(lesson, "lesson"), [])
        lesson["blocks"][4]["params"]["book"] = "stack"
        lesson["blocks"][4]["params"]["limitTicks"] = 20000
        errors = cv.validate_contract(lesson, "lesson")
        self.assertTrue(any("$.blocks[4].params.book" in e for e in errors), errors)
        self.assertTrue(any("$.blocks[4].params.limitTicks" in e for e in errors), errors)

    def test_course_levels_must_be_in_order(self):
        course = json.loads((cv.ROOT / "content" / "course-academy.json").read_text(encoding="utf-8"))
        course["levels"][0]["level"] = 2
        self.assertTrue(any("levels must be 1, 2, 3" in e for e in cv.validate_contract(course, "course")))


class ScenarioV2Tests(unittest.TestCase):
    def scenario(self, sid="S04"):
        return json.loads((cv.ROOT / "content" / "scenarios" / f"scenario-{sid}.json").read_text(encoding="utf-8"))

    def test_shipped_scenarios_are_valid(self):
        for sid in ("S01", "S04", "S09"):
            self.assertEqual(cv.validate_contract(self.scenario(sid), "scenario"), [], sid)

    def test_hidden_information_rules(self):
        s = self.scenario()
        s["summary"] = "Watch for the Private upgrade that arrives later in the session."
        self.assertIn('$: public text mentions the private headline "Private upgrade"', cv.validate_contract(s, "scenario"))
        s = self.scenario()
        s["revealPolicy"] = "public_only"
        errors = cv.validate_contract(s, "scenario")
        self.assertIn("$.revealPolicy: a scenario with private shocks must reveal them after the run (reveal_private_after_finish)", errors)
        s = self.scenario()
        s["agents"] = [a for a in s["agents"] if a["type"] != "informed_trader"]
        self.assertIn("$.shocks: a private shock needs an informed_trader to act on it; otherwise nothing in the market reflects it", cv.validate_contract(s, "scenario"))
        s = self.scenario()
        s["difficulty"] = "beginner"
        self.assertIn("$.difficulty: beginner scenarios have no informed traders or private information", cv.validate_contract(s, "scenario"))

    def test_timing_price_and_agent_rules(self):
        s = self.scenario("S09")
        s["shocks"][0]["atMs"] = 90000
        self.assertIn("$.shocks[0].atMs: the shock at 90000 ms is not before the end of the session (90000 ms)", cv.validate_contract(s, "scenario"))
        s = self.scenario("S09")
        s["shocks"][0]["deltaTicks"] = -9950
        self.assertTrue(any("the price could fall to zero" in e for e in cv.validate_contract(s, "scenario")))
        s = self.scenario("S09")
        s["agents"] = [{"type": "uninformed_maker", "count": 2}]
        self.assertIn("$.agents: needs a noise_taker or informed_trader: without takers nobody ever trades with the player", cv.validate_contract(s, "scenario"))
        s = self.scenario("S09")
        s["skillTags"] = ["risk", "risk"]
        self.assertIn("$.skillTags: duplicate skill tag", cv.validate_contract(s, "scenario"))


class ScenarioCheckpointTests(unittest.TestCase):
    def scenario(self, sid):
        return json.loads((cv.ROOT / "content" / "scenarios" / f"scenario-{sid}.json").read_text(encoding="utf-8"))

    def test_checkpoint_rules_match_the_app(self):
        s = self.scenario("S05")
        self.assertEqual(cv.validate_contract(s, "scenario"), [])
        s["checkpoints"] = [{"atMs": 45000, "title": "Look here", "text": "Something to review at this point."}]
        self.assertIn("$.checkpoints[0].atMs: checkpoints fall on round boundaries (multiples of 10000 ms), found 45000", cv.validate_contract(s, "scenario"))
        s = self.scenario("S04")
        s["checkpoints"] = [{"atMs": 50000, "title": "Look here", "text": "Something to review at this point."}]
        self.assertIn("$.checkpoints[0].atMs: a checkpoint within 10 seconds after a private shock would reveal when it happened", cv.validate_contract(s, "scenario"))

    def test_spread_override_only_for_makers(self):
        s = self.scenario("S06")
        self.assertEqual(cv.validate_contract(s, "scenario"), [])
        s["agents"][0]["halfSpreadTicks"] = 3
        self.assertIn("$.agents[0].halfSpreadTicks: only market makers quote a spread", cv.validate_contract(s, "scenario"))


class ScenarioRegimeTests(unittest.TestCase):
    def scenario(self, sid):
        return json.loads((cv.ROOT / "content" / "scenarios" / f"scenario-{sid}.json").read_text(encoding="utf-8"))

    def test_regime_and_chapter_rules_match_the_app(self):
        for sid in ("S09", "S10"):
            self.assertEqual(cv.validate_contract(self.scenario(sid), "scenario"), [])
        s = self.scenario("S09")
        s["eventModel"]["regimes"] = [{"fromMs": 0, "volatilityTicks": 5}]
        self.assertIn("$.eventModel.regimes[0]: the first regime starts at 0 ms with the scenario volatilityTicks", cv.validate_contract(s, "scenario"))
        s = self.scenario("S09")
        s["chapters"] = [{"fromMs": 0, "title": "Start"}, {"fromMs": 35000, "title": "Storm"}]
        self.assertIn("$.chapters[1].fromMs: chapters start on round boundaries (multiples of 10000 ms), found 35000", cv.validate_contract(s, "scenario"))
        s = self.scenario("S09")
        s["prerequisiteLessons"] = ["L1"]
        self.assertTrue(any(e.startswith("$.prerequisiteLessons[0]") for e in cv.validate_contract(s, "scenario")))


class QuestionV2Tests(unittest.TestCase):
    def question(self, qid):
        return json.loads((cv.ROOT / "content" / "questions" / f"question-{qid}.json").read_text(encoding="utf-8"))

    def test_every_type_is_accepted_and_malformed_keys_are_refused(self):
        for qid in ("Q001", "Q026", "Q027", "Q028", "Q029"):
            self.assertEqual(cv.validate_contract(self.question(qid), "question"), [], qid)
        q = self.question("Q026")
        del q["answer"]
        self.assertEqual(cv.validate_contract(q, "question"), ['$: missing required property "answer" for a numeric question'])
        q = self.question("Q026")
        q["correctIds"] = ["A"]
        self.assertEqual(cv.validate_contract(q, "question"), ['$: unexpected property "correctIds" for a numeric question'])
        q = self.question("Q027")
        q["correctIds"] = ["A", "B", "C", "D"]
        self.assertEqual(cv.validate_contract(q, "question"), ["$.correctIds: multi_select needs at least one wrong option"])
        q = self.question("Q027")
        q["options"][1]["text"] = q["options"][0]["text"]
        self.assertEqual(cv.validate_contract(q, "question"), ["$.options: option texts must be unique"])
        q = self.question("Q028")
        q["action"]["expect"]["minPriceTicks"] = 10_005
        self.assertEqual(cv.validate_contract(q, "question"), ["$.action.expect: minPriceTicks is above maxPriceTicks: no answer can be correct"])
        q = self.question("Q028")
        q["action"]["book"]["bids"][0]["priceTicks"] = 10_002
        self.assertEqual(cv.validate_contract(q, "question"), ["$.action.book: the best bid must be below the best ask"])


class NegativeFixtureTests(unittest.TestCase):
    def test_every_tampered_fixture_fails_with_its_expected_message(self):
        count, problems = cv.check_negative_cases(EXAMPLES / "invalid")
        self.assertEqual(problems, [])
        self.assertGreaterEqual(count, 9)


if __name__ == "__main__":
    unittest.main()
