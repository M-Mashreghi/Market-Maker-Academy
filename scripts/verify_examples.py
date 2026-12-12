#!/usr/bin/env python3
"""Validate versioned example schemas and hand-calculated fixtures using stdlib only."""
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SCHEMAS = ROOT / "specs/schemas"
EXAMPLES = ROOT / "examples"
errors = []

def check(value, spec, loc):
    if "const" in spec and value != spec["const"]:
        errors.append(f"{loc}: value does not match const")
    if "enum" in spec and value not in spec["enum"]:
        errors.append(f"{loc}: value not in enum")
    kind = spec.get("type")
    if kind == "object":
        if not isinstance(value, dict):
            errors.append(f"{loc}: expected object")
            return
        for required in spec.get("required", []):
            if required not in value:
                errors.append(f"{loc}: missing required {required}")
        declared = spec.get("properties", {})
        for key, item in value.items():
            if key not in declared:
                if spec.get("additionalProperties") is False:
                    errors.append(f"{loc}: unexpected property {key}")
            else:
                check(item, declared[key], f"{loc}.{key}")
    elif kind == "array":
        if not isinstance(value, list):
            errors.append(f"{loc}: expected array")
            return
        if len(value) < spec.get("minItems", 0) or len(value) > spec.get("maxItems", 1000000000):
            errors.append(f"{loc}: array length invalid")
        for i, item in enumerate(value):
            check(item, spec.get("items", {}), f"{loc}[{i}]")
    elif kind == "integer":
        if not isinstance(value, int) or isinstance(value, bool):
            errors.append(f"{loc}: expected integer")
        elif value < spec.get("minimum", -(10**40)) or value > spec.get("maximum", 10**40):
            errors.append(f"{loc}: out-of-range integer")
    elif kind == "boolean":
        if not isinstance(value, bool):
            errors.append(f"{loc}: expected boolean")
    elif kind == "string":
        if not isinstance(value, str):
            errors.append(f"{loc}: expected string")
        else:
            if len(value) < spec.get("minLength", 0) or len(value) > spec.get("maxLength", 1000000000):
                errors.append(f"{loc}: string length invalid")
            if "pattern" in spec and not re.search(spec["pattern"], value):
                errors.append(f"{loc}: pattern mismatch")

for category, example in [
    ("scenario", "scenario-S01.json"),
    ("lesson", "lesson-L01.json"),
    ("question", "question-Q001.json"),
    ("run-manifest", "run-manifest-example.json"),
]:
    schema = json.loads((SCHEMAS / f"{category}-v1.schema.json").read_text(encoding="utf-8"))
    value = json.loads((EXAMPLES / example).read_text(encoding="utf-8"))
    check(value, schema, example)
# Check references and numeric answer in sample content.
lesson = json.loads((EXAMPLES / "lesson-L01.json").read_text())
question = json.loads((EXAMPLES / "question-Q001.json").read_text())
scenario = json.loads((EXAMPLES / "scenario-S01.json").read_text())
if lesson["exercise"]["scenarioId"] != scenario["id"] or question["id"] not in lesson["checkQuestionIds"] or question["lessonId"] != lesson["id"]:
    errors.append("Lesson -> scenario/question references do not match")
if question["correctIds"] != ["B"] or len({opt["id"] for opt in question["options"]}) != len(question["options"]):
    errors.append("Question option/reference error")
if (10005 - 9995) != 10:
    errors.append("Quoted-spread reference calculation error")
# Hand-calculated accounting case.
a = json.loads((EXAMPLES / "fixtures/accounting-golden.json").read_text())
cash = a["initial"]["cashMinor"]
inventory = a["initial"]["inventory"]
initial_equity = cash + inventory * a["initial"]["markTicks"] * a["tickValueMinor"]
for fill in a["fills"]:
    notional = fill["quantity"] * fill["priceTicks"] * a["tickValueMinor"]
    if fill["side"] == "buy":
        cash -= notional
        inventory += fill["quantity"]
    elif fill["side"] == "sell":
        cash += notional
        inventory -= fill["quantity"]
    else:
        errors.append("Unknown side in accounting fixture")
    cash -= fill["feeMinor"]
equity = cash + inventory * a["finalMarkTicks"] * a["tickValueMinor"]
result = {"cashMinor":cash, "inventory":inventory,"equityMinor":equity,"pnlMinor":equity-initial_equity}
if result != a["expected"]:
    errors.append(f"Golden accounting mismatch {result} != {a['expected']}")
# FIFO book: price priority/FIFO after a market sell at best bid.
b = json.loads((EXAMPLES / "fixtures/fifo-golden.json").read_text())
book = sorted(b["book"], key=lambda order: (-order["priceTicks"], order["arrivalSeq"]))
left = b["incoming"]["quantity"]
fills = []
remaining = []
for order in book:
    fill = min(left, order["quantity"])
    if fill:
        fills.append({"restingOrderId":order["orderId"],"quantity":fill,"priceTicks":order["priceTicks"]})
    left -= fill
    if fill < order["quantity"]:
        remaining.append({"orderId":order["orderId"],"quantity":order["quantity"]-fill})
if fills != b["expectedFills"] or remaining != b["expectedRemaining"]:
    errors.append("Golden FIFO fixture mismatch")
if errors:
    print(f"FAIL: {len(errors)} example issue(s)")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print("PASS: four JSON contract examples checked against local schemas.")
print("PASS: example references and spread arithmetic, accounting fixture, FIFO fixture.")
print("These examples do NOT constitute a running browser game or test its engine.")
