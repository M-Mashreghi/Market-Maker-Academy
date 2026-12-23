#!/usr/bin/env python3
"""Standard-library validator for Market Maker Academy data contracts (TASK-0.7).

Validates JSON contract files (scenarios, lessons, questions, run manifests)
against the versioned schemas in specs/schemas, checks cross-file references,
and independently recomputes the golden accounting and FIFO fixtures.

Design rules (docs/DATA_CONTRACTS.md, "Schema v1 and version compatibility"):
- Fail closed: a schema keyword this validator does not implement is an error,
  so a schema can never be silently under-checked.
- Imported data is bounded data only: size and depth limits, no duplicate
  keys, no NaN/Infinity, integers must be JSON integers.
- Every error names the file, the JSON path, what was expected and what was
  found, so a contributor can fix it without reading this code.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import json
import re
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_DIR = ROOT / "specs" / "schemas"

MAX_FILE_BYTES = 256 * 1024
MAX_DEPTH = 32
MAX_SAFE_INTEGER = 2**53 - 1

# JSON Schema 2020-12 subset implemented below. Annotation-only keywords are accepted and ignored.
VALIDATION_KEYWORDS = {
    "type", "const", "enum", "required", "properties", "additionalProperties", "items",
    "minItems", "maxItems", "minLength", "maxLength", "pattern", "minimum", "maximum",
}
ANNOTATION_KEYWORDS = {"$schema", "$id", "title", "description"}

# kind -> {schemaVersion -> schema file}. Add an entry (and a migration note) for each new major version.
SCHEMA_REGISTRY: dict[str, dict[int, str]] = {
    "scenario": {1: "scenario-v1.schema.json", 2: "scenario-v2.schema.json"},
    "lesson": {1: "lesson-v1.schema.json", 2: "lesson-v2.schema.json"},
    "course": {1: "course-v1.schema.json"},
    "glossary": {1: "glossary-v1.schema.json"},
    "question": {1: "question-v1.schema.json", 2: "question-v2.schema.json"},
    "run-manifest": {1: "run-manifest-v1.schema.json"},
}

# File name prefix -> contract kind. Longest prefix first so "run-manifest-" wins.
KIND_PREFIXES = [("run-manifest-", "run-manifest"), ("scenario-", "scenario"), ("lesson-", "lesson"), ("question-", "question"), ("course-", "course"), ("glossary-", "glossary")]


class SchemaError(Exception):
    """The schema itself is unusable (programming error, not a data error)."""


class DataError(Exception):
    """The data file cannot be parsed as bounded, strict JSON."""


@dataclass(frozen=True)
class Document:
    path: Path
    kind: str
    value: Any


def describe(value: Any) -> str:
    if isinstance(value, bool):
        return f"boolean {str(value).lower()}"
    if value is None:
        return "null"
    if isinstance(value, int):
        return f"integer {value}"
    if isinstance(value, float):
        return f"number {value!r}"
    if isinstance(value, str):
        shown = value if len(value) <= 40 else value[:37] + "..."
        return f"string {json.dumps(shown)}"
    if isinstance(value, list):
        return f"array of {len(value)} item(s)"
    return "object"


# ---------------------------------------------------------------- strict JSON loading

def _no_duplicates(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise DataError(f"duplicate key {json.dumps(key)}; each key may appear once per object")
        result[key] = value
    return result


def _reject_constant(name: str) -> Any:
    raise DataError(f"{name} is not valid JSON data; use a finite number")


def _check_depth(value: Any, depth: int = 0) -> None:
    if depth > MAX_DEPTH:
        raise DataError(f"nesting deeper than {MAX_DEPTH} levels")
    if isinstance(value, dict):
        for item in value.values():
            _check_depth(item, depth + 1)
    elif isinstance(value, list):
        for item in value:
            _check_depth(item, depth + 1)


def load_strict_json_text(text: str) -> Any:
    if len(text.encode("utf-8")) > MAX_FILE_BYTES:
        raise DataError(f"file larger than {MAX_FILE_BYTES} bytes")
    try:
        value = json.loads(text, object_pairs_hook=_no_duplicates, parse_constant=_reject_constant)
    except json.JSONDecodeError as exc:
        raise DataError(f"invalid JSON at line {exc.lineno}, column {exc.colno}: {exc.msg}") from exc
    _check_depth(value)
    return value


def load_strict_json(path: Path) -> Any:
    if path.stat().st_size > MAX_FILE_BYTES:
        raise DataError(f"file larger than {MAX_FILE_BYTES} bytes")
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise DataError("file is not UTF-8 text") from exc
    return load_strict_json_text(text)


# ---------------------------------------------------------------- schema validation

def check_schema(schema: Any, path: str = "#") -> None:
    """Raise SchemaError for keywords the validator does not implement."""
    if not isinstance(schema, dict):
        raise SchemaError(f"{path}: schema must be an object")
    for key, sub in schema.items():
        if key in ANNOTATION_KEYWORDS:
            continue
        if key not in VALIDATION_KEYWORDS:
            raise SchemaError(f"{path}: unsupported schema keyword {json.dumps(key)}; extend contract_validator.py first")
        if key == "properties":
            for name, prop in sub.items():
                check_schema(prop, f"{path}/properties/{name}")
        elif key == "items":
            check_schema(sub, f"{path}/items")
        elif key == "additionalProperties" and sub is not False:
            raise SchemaError(f"{path}: only additionalProperties: false is supported")
        elif key == "pattern" and not (isinstance(sub, str) and sub.startswith("^") and sub.endswith("$")):
            raise SchemaError(f"{path}: pattern {json.dumps(sub)} must be anchored with ^ and $")
        elif key == "type" and sub not in {"object", "array", "integer", "number", "boolean", "string"}:
            raise SchemaError(f"{path}: unsupported type {json.dumps(sub)}")


def validate(value: Any, schema: dict[str, Any], path: str = "$") -> list[str]:
    errors: list[str] = []
    if "const" in schema and (value != schema["const"] or type(value) is not type(schema["const"])):
        errors.append(f"{path}: expected {describe(schema['const'])}, found {describe(value)}")
    if "enum" in schema and value not in schema["enum"]:
        allowed = ", ".join(json.dumps(v) for v in schema["enum"])
        errors.append(f"{path}: expected one of {allowed}; found {describe(value)}")
    kind = schema.get("type")
    if kind == "object":
        if not isinstance(value, dict):
            return errors + [f"{path}: expected object, found {describe(value)}"]
        for name in schema.get("required", []):
            if name not in value:
                errors.append(f"{path}: missing required property {json.dumps(name)}")
        declared = schema.get("properties", {})
        for name, item in value.items():
            if name in declared:
                errors.extend(validate(item, declared[name], f"{path}.{name}"))
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: unexpected property {json.dumps(name)}; allowed: {', '.join(sorted(declared))}")
    elif kind == "array":
        if not isinstance(value, list):
            return errors + [f"{path}: expected array, found {describe(value)}"]
        if len(value) < schema.get("minItems", 0):
            errors.append(f"{path}: expected at least {schema['minItems']} item(s), found {len(value)}")
        if "maxItems" in schema and len(value) > schema["maxItems"]:
            errors.append(f"{path}: expected at most {schema['maxItems']} item(s), found {len(value)}")
        for index, item in enumerate(value):
            errors.extend(validate(item, schema.get("items", {}), f"{path}[{index}]"))
    elif kind == "integer":
        if not isinstance(value, int) or isinstance(value, bool):
            return errors + [f"{path}: expected integer, found {describe(value)}"]
        if abs(value) > MAX_SAFE_INTEGER:
            errors.append(f"{path}: integer {value} exceeds the safe range +/-{MAX_SAFE_INTEGER}")
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: expected integer >= {schema['minimum']}, found {value}")
        if "maximum" in schema and value > schema["maximum"]:
            errors.append(f"{path}: expected integer <= {schema['maximum']}, found {value}")
    elif kind == "number":
        if not isinstance(value, (int, float)) or isinstance(value, bool) or value != value or value in (float("inf"), float("-inf")):
            return errors + [f"{path}: expected a finite number, found {describe(value)}"]
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: expected number >= {schema['minimum']}, found {value}")
        if "maximum" in schema and value > schema["maximum"]:
            errors.append(f"{path}: expected number <= {schema['maximum']}, found {value}")
    elif kind == "boolean":
        if not isinstance(value, bool):
            errors.append(f"{path}: expected boolean, found {describe(value)}")
    elif kind == "string":
        if not isinstance(value, str):
            return errors + [f"{path}: expected string, found {describe(value)}"]
        if len(value) < schema.get("minLength", 0):
            errors.append(f"{path}: expected at least {schema['minLength']} character(s), found {len(value)}")
        if "maxLength" in schema and len(value) > schema["maxLength"]:
            errors.append(f"{path}: expected at most {schema['maxLength']} character(s), found {len(value)}")
        # "$" in Python also matches before a trailing newline; "\Z" does not.
        if "pattern" in schema and not re.search(schema["pattern"][:-1] + r"\Z", value):
            errors.append(f"{path}: {describe(value)} does not match pattern {schema['pattern']}")
    return errors


_schema_cache: dict[tuple[str, int], dict[str, Any]] = {}


def load_schema(kind: str, version: int) -> dict[str, Any]:
    key = (kind, version)
    if key not in _schema_cache:
        schema = load_strict_json(SCHEMA_DIR / SCHEMA_REGISTRY[kind][version])
        check_schema(schema)
        _schema_cache[key] = schema
    return _schema_cache[key]


def kind_for(path: Path) -> str | None:
    for prefix, kind in KIND_PREFIXES:
        if path.name.startswith(prefix):
            return kind
    return None


def validate_contract(value: Any, kind: str) -> list[str]:
    """Version dispatch plus schema validation and per-document semantic checks."""
    if not isinstance(value, dict):
        return [f"$: expected object, found {describe(value)}"]
    version = value.get("schemaVersion")
    supported = sorted(SCHEMA_REGISTRY[kind])
    if not isinstance(version, int) or isinstance(version, bool):
        return [f"$.schemaVersion: required integer; supported {kind} versions: {supported}"]
    if version not in SCHEMA_REGISTRY[kind]:
        return [f"$.schemaVersion: unsupported {kind} schema version {version}; supported: {supported}. "
                "Newer files need a newer app; older files need a documented migration."]
    errors = validate(value, load_schema(kind, version))
    if errors:
        return errors
    return semantic_checks(value, kind)


QUESTION_KEYS = {"single_select": {"options", "correctIds"}, "multi_select": {"options", "correctIds"}, "numeric": {"answer"}, "action": {"action"}}


def question_checks(q: dict[str, Any]) -> list[str]:
    """Answer keys present for the type and only for it; no impossible or ambiguous answers (TASK-5.1.4)."""
    errors: list[str] = []
    qtype = q["type"]
    if q["schemaVersion"] >= 2:
        for key in sorted({"options", "correctIds", "answer", "action"}):
            if key in QUESTION_KEYS[qtype] and key not in q:
                errors.append(f"$: missing required property {json.dumps(key)} for a {qtype} question")
            elif key not in QUESTION_KEYS[qtype] and key in q:
                errors.append(f"$: unexpected property {json.dumps(key)} for a {qtype} question")
        if errors:
            return errors
        if len(set(q.get("categories", []))) != len(q.get("categories", [])):
            errors.append("$.categories: duplicate categories")
    if qtype in ("single_select", "multi_select"):
        option_ids = [o["id"] for o in q["options"]]
        if len(set(option_ids)) != len(option_ids):
            errors.append(f"$.options: option ids must be unique, found {option_ids}")
        # Texts that differ only in case, spacing or punctuation count as duplicates (TASK-5.7.3).
        texts = [" ".join(re.sub(r"[^a-z0-9.+-]+", " ", o["text"].lower()).split()) for o in q["options"]]
        if q["schemaVersion"] >= 2 and len(set(texts)) != len(texts):
            errors.append("$.options: option texts must be unique")
        for i, cid in enumerate(q["correctIds"]):
            if cid not in option_ids:
                errors.append(f"$.correctIds[{i}]: {json.dumps(cid)} is not an option id; options: {option_ids}")
        if len(set(q["correctIds"])) != len(q["correctIds"]):
            errors.append("$.correctIds: duplicate answer ids")
        if qtype == "single_select" and len(q["correctIds"]) != 1:
            errors.append(f"$.correctIds: single_select needs exactly 1 correct id, found {len(q['correctIds'])}")
        if qtype == "multi_select" and q["schemaVersion"] >= 2 and len(set(q["correctIds"])) == len(option_ids):
            errors.append("$.correctIds: multi_select needs at least one wrong option")
    elif qtype == "action":
        bids, asks, e = q["action"]["book"]["bids"], q["action"]["book"]["asks"], q["action"]["expect"]
        for i in range(1, len(bids)):
            if bids[i]["priceTicks"] >= bids[i - 1]["priceTicks"]:
                errors.append(f"$.action.book.bids[{i}]: bids must fall strictly from best to worst")
        for i in range(1, len(asks)):
            if asks[i]["priceTicks"] <= asks[i - 1]["priceTicks"]:
                errors.append(f"$.action.book.asks[{i}]: asks must rise strictly from best to worst")
        if bids[0]["priceTicks"] >= asks[0]["priceTicks"]:
            errors.append("$.action.book: the best bid must be below the best ask")
        if e["minQuantity"] > e["maxQuantity"]:
            errors.append("$.action.expect: minQuantity is above maxQuantity: no answer can be correct")
        if e["kind"] == "place_limit":
            if "minPriceTicks" not in e or "maxPriceTicks" not in e:
                errors.append("$.action.expect: a limit order answer needs minPriceTicks and maxPriceTicks")
            elif e["minPriceTicks"] > e["maxPriceTicks"]:
                errors.append("$.action.expect: minPriceTicks is above maxPriceTicks: no answer can be correct")
        elif "minPriceTicks" in e or "maxPriceTicks" in e:
            errors.append("$.action.expect: a market order answer has no price range")
    return errors


def semantic_checks(value: dict[str, Any], kind: str) -> list[str]:
    errors: list[str] = []
    if kind == "scenario":
        p, asset = value["portfolio"], value["asset"]
        if p["initialInventory"] > p["maxAbsInventory"]:
            errors.append(f"$.portfolio.initialInventory: {p['initialInventory']} exceeds maxAbsInventory {p['maxAbsInventory']}")
        inventory_value = p["initialInventory"] * asset["initialMidTicks"] * asset["tickValueMinor"]
        if p["initialCashMinor"] + inventory_value > MAX_SAFE_INTEGER:
            errors.append("$.portfolio: initial cash plus inventory value exceeds the safe integer range")
        if value["schemaVersion"] >= 2:
            errors.extend(scenario_v2_checks(value))
    elif kind == "question":
        errors.extend(question_checks(value))
    elif kind == "lesson":
        ids = value["checkQuestionIds"]
        if len(set(ids)) != len(ids):
            errors.append("$.checkQuestionIds: duplicate question ids")
        if value["schemaVersion"] >= 2:
            errors.extend(lesson_v2_checks(value))
    elif kind == "course":
        levels = [lv["level"] for lv in value["levels"]]
        if levels != list(range(1, len(levels) + 1)):
            errors.append(f"$.levels: levels must be 1, 2, 3 ... in order, found {levels}")
        ids = [i for lv in value["levels"] for i in lv["lessonIds"]]
        if len(set(ids)) != len(ids):
            errors.append("$.levels: a lesson id is listed twice")
    elif kind == "glossary":
        ids = [t["id"] for t in value["terms"]]
        if len(set(ids)) != len(ids):
            errors.append("$.terms: duplicate term ids")
        for i, t in enumerate(value["terms"]):
            for r in t.get("related", []):
                if r not in ids:
                    errors.append(f"$.terms[{i}].related: unknown term {json.dumps(r)}")
            errors.extend(f"$.terms[{i}].definition: {e}" for e in markup_problems(t["definition"]))
    elif kind == "run-manifest":
        previous_ts = 0
        for i, action in enumerate(value["actionLog"]):
            if action["seq"] != i:
                errors.append(f"$.actionLog[{i}].seq: expected {i} (gap-free from 0), found {action['seq']}")
            if action["virtualTimestamp"] < previous_ts:
                errors.append(f"$.actionLog[{i}].virtualTimestamp: {action['virtualTimestamp']} goes back in time (previous {previous_ts})")
            previous_ts = action["virtualTimestamp"]
    return errors


def scenario_v2_checks(s: dict) -> list[str]:
    """Rules across fields of a playable scenario file; src/content/scenarios.ts implements the same list."""
    errors: list[str] = []
    for i, a in enumerate(s["agents"]):
        if "halfSpreadTicks" in a and a["type"] not in ("uninformed_maker", "inventory_maker"):
            errors.append(f"$.agents[{i}].halfSpreadTicks: only market makers quote a spread")
    if len(set(s["skillTags"])) != len(s["skillTags"]):
        errors.append("$.skillTags: duplicate skill tag")
    types = {a["type"] for a in s["agents"]}
    if not types & {"noise_taker", "informed_trader"}:
        errors.append("$.agents: needs a noise_taker or informed_trader: without takers nobody ever trades with the player")
    if sum(a["count"] for a in s["agents"]) > 25:
        errors.append("$.agents: more than 25 agents in total")
    shocks = s["shocks"]
    if len({x["id"] for x in shocks}) != len(shocks):
        errors.append("$.shocks: duplicate shock id")
    for i, x in enumerate(shocks):
        if x["atMs"] >= s["durationVirtualSec"] * 1000:
            errors.append(f"$.shocks[{i}].atMs: the shock at {x['atMs']} ms is not before the end of the session ({s['durationVirtualSec'] * 1000} ms)")
        if i > 0 and x["atMs"] < shocks[i - 1]["atMs"]:
            errors.append(f"$.shocks[{i}].atMs: shocks must be listed in time order")
    level = low = s["asset"]["initialMidTicks"]
    for x in shocks:
        level += x["deltaTicks"]
        low = min(low, level)
    regimes = s["eventModel"].get("regimes", [])
    for i, r in enumerate(regimes):
        if i == 0 and (r["fromMs"] != 0 or r["volatilityTicks"] != s["eventModel"]["volatilityTicks"]):
            errors.append("$.eventModel.regimes[0]: the first regime starts at 0 ms with the scenario volatilityTicks")
        if r["fromMs"] % 1000 != 0:
            errors.append(f"$.eventModel.regimes[{i}].fromMs: regimes switch on whole seconds, found {r['fromMs']}")
        if r["fromMs"] >= s["durationVirtualSec"] * 1000:
            errors.append(f"$.eventModel.regimes[{i}].fromMs: {r['fromMs']} ms is not before the end of the session")
        if i > 0 and r["fromMs"] <= regimes[i - 1]["fromMs"]:
            errors.append(f"$.eventModel.regimes[{i}].fromMs: regimes must be in time order")
    vol = max([s["eventModel"]["volatilityTicks"], *(r["volatilityTicks"] for r in regimes)])
    if low - 10 * vol < 1:
        errors.append(f"$.shocks: the price could fall to zero: the lowest shock level {low} leaves less than 10 x volatilityTicks ({10 * vol}) above 1 tick")
    private = [x for x in shocks if x["visibility"] == "private"]
    if private:
        if "informed_trader" not in types:
            errors.append("$.shocks: a private shock needs an informed_trader to act on it; otherwise nothing in the market reflects it")
        if s["revealPolicy"] != "reveal_private_after_finish":
            errors.append("$.revealPolicy: a scenario with private shocks must reveal them after the run (reveal_private_after_finish)")
        public = "\n".join([s["title"], s["summary"], s["goal"], *s["notes"], *s["objectives"], *(c["title"] + "\n" + c["text"] for c in s.get("checkpoints", [])), *(c["title"] for c in s.get("chapters", []))]).lower()
        for x in private:
            if x["headline"].lower() in public:
                errors.append(f"$: public text mentions the private headline {json.dumps(x['headline'])}")
    chapters = s.get("chapters", [])
    for i, c in enumerate(chapters):
        if i == 0 and c["fromMs"] != 0:
            errors.append("$.chapters[0].fromMs: the first chapter starts at 0 ms")
        if c["fromMs"] % 10000 != 0:
            errors.append(f"$.chapters[{i}].fromMs: chapters start on round boundaries (multiples of 10000 ms), found {c['fromMs']}")
        if c["fromMs"] >= s["durationVirtualSec"] * 1000:
            errors.append(f"$.chapters[{i}].fromMs: {c['fromMs']} ms is not before the end of the session")
        if i > 0 and c["fromMs"] <= chapters[i - 1]["fromMs"]:
            errors.append(f"$.chapters[{i}].fromMs: chapters must be in time order")
    if len(set(s.get("prerequisiteLessons", []))) != len(s.get("prerequisiteLessons", [])):
        errors.append("$.prerequisiteLessons: lessons are listed once each")
    checkpoints = s.get("checkpoints", [])
    for i, c in enumerate(checkpoints):
        if c["atMs"] % 10000 != 0:
            errors.append(f"$.checkpoints[{i}].atMs: checkpoints fall on round boundaries (multiples of 10000 ms), found {c['atMs']}")
        if c["atMs"] >= s["durationVirtualSec"] * 1000:
            errors.append(f"$.checkpoints[{i}].atMs: {c['atMs']} ms is not before the end of the session")
        if i > 0 and c["atMs"] <= checkpoints[i - 1]["atMs"]:
            errors.append(f"$.checkpoints[{i}].atMs: checkpoints must be in time order, one per round boundary")
        if any(x["atMs"] <= c["atMs"] < x["atMs"] + 10000 for x in private):
            errors.append(f"$.checkpoints[{i}].atMs: a checkpoint within 10 seconds after a private shock would reveal when it happened")
    if "informed_trader" in types and s["revealPolicy"] != "reveal_private_after_finish":
        errors.append("$.revealPolicy: a scenario with informed traders must explain their information after the run (reveal_private_after_finish)")
    if s["difficulty"] == "beginner" and ("informed_trader" in types or private):
        errors.append("$.difficulty: beginner scenarios have no informed traders or private information")
    return errors


# Fields each lesson block kind needs (and may use). Text is a small safe markup, see markup_problems.
LESSON_BLOCK_FIELDS = {
    "introduction": ({"text"}, {"title"}),
    "explanation": ({"text"}, {"title"}),
    "worked_example": ({"text"}, {"title"}),
    "warning": ({"text"}, {"title"}),
    "formula": ({"expression", "variables", "text"}, {"title"}),
    "lab": ({"lab", "text", "params"}, {"title"}),
}
LAB_PARAMS = {
    "quote_spread": ({"bidTicks", "askTicks"}, set()),
    "order_trace": ({"size"}, {"limitTicks", "book"}),
    "expected_value": (set(), set()),
    "market_sandbox": ({"scenarioId", "seed", "runSeconds"}, {"bidTicks", "askTicks", "size"}),
}
TERM_LINK = re.compile(r"\[\[([a-z][a-z0-9-]*)(\|[^\]\[|]+)?\]\]")


def markup_problems(text: str) -> list[str]:
    """Lesson markup: paragraphs, "- " lists, **bold**, *emphasis*, `code`, [[term]] and [[term|label]].
    No HTML and no links: content is data, and the app is offline."""
    problems = []
    if re.search(r"<[A-Za-z/!]", text):
        problems.append("contains an HTML tag; lesson text is plain markup only")
    if re.search(r"https?://|www\.|\]\(", text):
        problems.append("contains a link; lessons may not link outside the app")
    rest = TERM_LINK.sub("", text)
    if "[[" in rest or "]]" in rest:
        problems.append("has a malformed [[term]] link")
    return problems


def lesson_v2_checks(value: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if value["id"] in value["prerequisites"]:
        errors.append("$.prerequisites: a lesson cannot require itself")
    for name in ("prerequisites", "skillTags", "glossaryTerms"):
        if len(set(value[name])) != len(value[name]):
            errors.append(f"$.{name}: duplicate entries")
    labs = 0
    for i, block in enumerate(value["blocks"]):
        required, optional = LESSON_BLOCK_FIELDS[block["kind"]]
        present = set(block) - {"kind"}
        for missing in sorted(required - present):
            errors.append(f"$.blocks[{i}]: a {block['kind']} block needs {json.dumps(missing)}")
        for extra in sorted(present - required - optional):
            errors.append(f"$.blocks[{i}]: a {block['kind']} block may not have {json.dumps(extra)}")
        if "text" in block:
            errors.extend(f"$.blocks[{i}].text: {e}" for e in markup_problems(block["text"]))
        if block["kind"] == "lab" and "lab" in block and "params" in block:
            labs += 1
            need, may = LAB_PARAMS[block["lab"]]
            have = set(block["params"])
            for missing in sorted(need - have):
                errors.append(f"$.blocks[{i}].params: the {block['lab']} lab needs {json.dumps(missing)}")
            for extra in sorted(have - need - may):
                errors.append(f"$.blocks[{i}].params: the {block['lab']} lab does not use {json.dumps(extra)}")
            p = block["params"]
            if "bidTicks" in p and "askTicks" in p and p["bidTicks"] >= p["askTicks"]:
                errors.append(f"$.blocks[{i}].params: bidTicks must be below askTicks")
    if labs == 0:
        errors.append("$.blocks: a lesson needs at least one lab block (an interactive example)")
    return errors


def check_references(documents: list[Document]) -> list[str]:
    """Cross-file references: lessons -> scenarios/questions, questions -> lessons, manifests -> scenarios."""
    errors: list[str] = []
    by_kind: dict[str, dict[str, Document]] = {k: {} for k in SCHEMA_REGISTRY}
    for doc in documents:
        ident = doc.value.get("id") if isinstance(doc.value, dict) else None
        if ident is None:
            continue
        if ident in by_kind[doc.kind]:
            errors.append(f"{doc.path.name}: duplicate {doc.kind} id {ident} (also in {by_kind[doc.kind][ident].path.name})")
        by_kind[doc.kind][ident] = doc
    scenarios, lessons, questions = by_kind["scenario"], by_kind["lesson"], by_kind["question"]
    for doc in documents:
        v = doc.value
        if doc.kind == "lesson" and v["schemaVersion"] >= 2:
            for qid in v["checkQuestionIds"]:
                q = questions.get(qid)
                if q is None:
                    errors.append(f"{doc.path.name}: $.checkQuestionIds references missing question {qid}")
                elif q.value["lessonId"] != v["id"]:
                    errors.append(f"{doc.path.name}: question {qid} belongs to lesson {q.value['lessonId']}, not {v['id']}")
            if scenarios:
                used = [v["practice"]["scenarioId"]] + [b["params"]["scenarioId"] for b in v["blocks"] if b.get("kind") == "lab" and "scenarioId" in b.get("params", {})]
                for sid in used:
                    if sid not in scenarios:
                        errors.append(f"{doc.path.name}: scenario {sid} does not match any scenario file")
            for pre in v["prerequisites"]:
                if pre not in lessons:
                    errors.append(f"{doc.path.name}: $.prerequisites references missing lesson {pre}")
            for t in v["glossaryTerms"]:
                if not any(t in {x["id"] for x in g.value["terms"]} for g in by_kind["glossary"].values()):
                    errors.append(f"{doc.path.name}: $.glossaryTerms references missing term {t}")
        elif doc.kind == "lesson":
            if v["exercise"]["scenarioId"] not in scenarios:
                errors.append(f"{doc.path.name}: $.exercise.scenarioId {v['exercise']['scenarioId']} does not match any scenario file")
            for qid in v["checkQuestionIds"]:
                q = questions.get(qid)
                if q is None:
                    errors.append(f"{doc.path.name}: $.checkQuestionIds references missing question {qid}")
                elif q.value["lessonId"] != v["id"]:
                    errors.append(f"{doc.path.name}: question {qid} belongs to lesson {q.value['lessonId']}, not {v['id']}")
        elif doc.kind == "question" and v["lessonId"] not in lessons:
            errors.append(f"{doc.path.name}: $.lessonId {v['lessonId']} does not match any lesson file")
        elif doc.kind == "run-manifest":
            s = scenarios.get(v["scenarioId"])
            if s is None:
                errors.append(f"{doc.path.name}: $.scenarioId {v['scenarioId']} does not match any scenario file")
            elif s.value["version"] != v["scenarioVersion"]:
                errors.append(f"{doc.path.name}: $.scenarioVersion {v['scenarioVersion']} != scenario {v['scenarioId']} version {s.value['version']}")
    return errors


# ---------------------------------------------------------------- golden fixtures (independent recomputation)

def _require_int(value: Any, path: str, minimum: int = 0) -> int:
    if not isinstance(value, int) or isinstance(value, bool) or value < minimum or value > MAX_SAFE_INTEGER:
        raise ValueError(f"{path}: expected integer >= {minimum}, found {describe(value)}")
    return value


def recompute_accounting(fixture: dict[str, Any]) -> dict[str, int]:
    """Cash, inventory, equity and P&L from initial state and fills (all integer minor units)."""
    tick_value = _require_int(fixture["tickValueMinor"], "$.tickValueMinor", 1)
    initial = fixture["initial"]
    cash = _require_int(initial["cashMinor"], "$.initial.cashMinor")
    inventory = _require_int(initial["inventory"], "$.initial.inventory")
    initial_equity = cash + inventory * _require_int(initial["markTicks"], "$.initial.markTicks", 1) * tick_value
    for i, fill in enumerate(fixture["fills"]):
        qty = _require_int(fill["quantity"], f"$.fills[{i}].quantity", 1)
        notional = qty * _require_int(fill["priceTicks"], f"$.fills[{i}].priceTicks", 1) * tick_value
        fee = _require_int(fill["feeMinor"], f"$.fills[{i}].feeMinor")
        if fill["side"] == "buy":
            cash, inventory = cash - notional, inventory + qty
        elif fill["side"] == "sell":
            cash, inventory = cash + notional, inventory - qty
        else:
            raise ValueError(f"$.fills[{i}].side: expected \"buy\" or \"sell\", found {describe(fill['side'])}")
        cash -= fee
    equity = cash + inventory * _require_int(fixture["finalMarkTicks"], "$.finalMarkTicks", 1) * tick_value
    return {"cashMinor": cash, "inventory": inventory, "equityMinor": equity, "pnlMinor": equity - initial_equity}


def recompute_fifo(fixture: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Match an incoming order against the opposite side: best price first, then arrival (FIFO).

    Trades print at the resting order's price. A limit order stops at its limit;
    a market order's unfilled remainder is cancelled (not returned here).
    """
    incoming = fixture["incoming"]
    side = incoming["side"]
    if side not in {"buy", "sell"} or incoming["kind"] not in {"market", "limit"}:
        raise ValueError("$.incoming: side must be buy/sell and kind must be market/limit")
    opposite = "sell" if side == "buy" else "buy"
    resting = [o for o in fixture["book"] if o["side"] == opposite]
    seqs = [o["arrivalSeq"] for o in fixture["book"]]
    if len(set(seqs)) != len(seqs):
        raise ValueError("$.book: arrivalSeq values must be unique")
    if side == "sell":
        resting.sort(key=lambda o: (-o["priceTicks"], o["arrivalSeq"]))
    else:
        resting.sort(key=lambda o: (o["priceTicks"], o["arrivalSeq"]))
    limit = incoming.get("limitTicks") if incoming["kind"] == "limit" else None
    left = _require_int(incoming["quantity"], "$.incoming.quantity", 1)
    fills: list[dict[str, Any]] = []
    remaining: list[dict[str, Any]] = []
    for order in resting:
        crosses = limit is None or (order["priceTicks"] >= limit if side == "sell" else order["priceTicks"] <= limit)
        qty = min(left, order["quantity"]) if crosses else 0
        if qty:
            fills.append({"restingOrderId": order["orderId"], "quantity": qty, "priceTicks": order["priceTicks"]})
            left -= qty
        if qty < order["quantity"]:
            remaining.append({"orderId": order["orderId"], "quantity": order["quantity"] - qty})
    return fills, remaining


def check_fixtures(fixture_dir: Path) -> list[str]:
    return check_fixture_files(sorted(fixture_dir.glob("*.json")))


def check_fixture_files(paths: list[Path]) -> list[str]:
    errors: list[str] = []
    for path in paths:
        if not path.name.startswith(("accounting-", "fifo-")):
            errors.append(f"{path.name}: unknown fixture kind; names must start with accounting- or fifo-")
    for path in [p for p in paths if p.name.startswith("accounting-")]:
        try:
            fixture = load_strict_json(path)
            result = recompute_accounting(fixture)
        except (DataError, ValueError, KeyError, TypeError) as exc:
            errors.append(f"{path.name}: cannot recompute accounting: {exc}")
            continue
        if result != fixture["expected"]:
            errors.append(f"{path.name}: $.expected is {fixture['expected']} but recomputation gives {result}")
    for path in [p for p in paths if p.name.startswith("fifo-")]:
        try:
            fixture = load_strict_json(path)
            fills, remaining = recompute_fifo(fixture)
        except (DataError, ValueError, KeyError, TypeError) as exc:
            errors.append(f"{path.name}: cannot recompute FIFO: {exc}")
            continue
        if fills != fixture["expectedFills"]:
            errors.append(f"{path.name}: $.expectedFills is {fixture['expectedFills']} but price-time matching gives {fills}")
        if remaining != fixture["expectedRemaining"]:
            errors.append(f"{path.name}: $.expectedRemaining is {fixture['expectedRemaining']} but price-time matching gives {remaining}")
    return errors


# ---------------------------------------------------------------- entry points

def load_documents(paths: list[Path]) -> tuple[list[Document], list[str]]:
    documents: list[Document] = []
    errors: list[str] = []
    for path in paths:
        kind = kind_for(path)
        if kind is None:
            errors.append(f"{path.name}: unknown contract kind; file names must start with "
                          + ", ".join(p for p, _ in KIND_PREFIXES))
            continue
        try:
            value = load_strict_json(path)
        except DataError as exc:
            errors.append(f"{path.name}: {exc}")
            continue
        file_errors = validate_contract(value, kind)
        errors.extend(f"{path.name}: {e}" for e in file_errors)
        if not file_errors:
            documents.append(Document(path, kind, value))
    return documents, errors


def validate_content_tree(content_dir: Path) -> tuple[list[Document], list[str]]:
    """Validate every contract under content/ (any depth): course, glossary, lessons, questions.

    Also the playable scenarios in content/scenarios (schema v2): file names,
    unique mode ids, and every scenario a lesson practises in or uses in a lab.
    """
    paths = sorted(p for p in content_dir.rglob("*.json"))
    documents, errors = load_documents(paths)
    if errors:
        return documents, errors
    errors.extend(check_references(documents))
    lessons = {d.value["id"]: d for d in documents if d.kind == "lesson"}
    modes: dict[str, str] = {}
    for d in documents:
        if d.kind != "scenario":
            continue
        if d.value["schemaVersion"] != 2:
            errors.append(f"{d.path.name}: playable scenarios in content/ must use schema version 2")
            continue
        if d.path.name != f"scenario-{d.value['id']}.json":
            errors.append(f"{d.path.name}: the file name must be scenario-{d.value['id']}.json")
        mode = d.value["modeId"]
        if mode in modes:
            errors.append(f"{d.path.name}: modeId {json.dumps(mode)} is already used by {modes[mode]}")
        modes[mode] = d.path.name
    courses = [d for d in documents if d.kind == "course"]
    if len(courses) != 1 or len([d for d in documents if d.kind == "glossary"]) != 1:
        errors.append("content/: needs exactly one course- file and one glossary- file")
    listed: dict[str, int] = {}
    for course in courses:
        for level in course.value["levels"]:
            for lid in level["lessonIds"]:
                listed[lid] = level["level"]
                if lid not in lessons:
                    errors.append(f"{course.path.name}: level {level['level']} lists missing lesson {lid}")
                elif lessons[lid].value["level"] != level["level"]:
                    errors.append(f"{course.path.name}: lesson {lid} is level {lessons[lid].value['level']} but listed under level {level['level']}")
    order = [lid for c in courses for lv in c.value["levels"] for lid in lv["lessonIds"]]
    for lid, doc in lessons.items():
        if lid not in listed:
            errors.append(f"{doc.path.name}: lesson {lid} is not listed in the course")
        for pre in doc.value.get("prerequisites", []):
            if pre in order and lid in order and order.index(pre) >= order.index(lid):
                errors.append(f"{doc.path.name}: prerequisite {pre} comes after {lid} in the course order")
    return documents, errors


def validate_example_set(example_dir: Path) -> tuple[list[Document], list[str]]:
    """Validate every contract file directly in example_dir, then references and fixtures."""
    paths = sorted(p for p in example_dir.glob("*.json") if kind_for(p) is not None)
    documents, errors = load_documents(paths)
    if not errors:
        errors.extend(check_references(documents))
    fixture_dir = example_dir / "fixtures"
    if fixture_dir.is_dir():
        errors.extend(check_fixtures(fixture_dir))
    return documents, errors


def check_negative_cases(invalid_dir: Path) -> tuple[int, list[str]]:
    """Every file listed in expected-errors.json must FAIL with the expected message fragment."""
    problems: list[str] = []
    manifest = load_strict_json(invalid_dir / "expected-errors.json")
    listed = set(manifest)
    present = {p.name for p in invalid_dir.glob("*.json") if p.name != "expected-errors.json"}
    for name in sorted(present - listed):
        problems.append(f"invalid/{name}: negative fixture has no entry in expected-errors.json")
    for name in sorted(listed - present):
        problems.append(f"invalid/expected-errors.json: lists missing file {name}")
    for name in sorted(listed & present):
        path = invalid_dir / name
        if name.startswith(("accounting-", "fifo-")):
            errors = check_fixture_files([path])
        else:
            _, errors = load_documents([path])
        expected = manifest[name]
        if not errors:
            problems.append(f"invalid/{name}: tampered fixture unexpectedly PASSED validation")
        elif not any(expected in e for e in errors):
            problems.append(f"invalid/{name}: failed, but not with expected message {json.dumps(expected)}; got {errors}")
    return len(listed & present), problems

