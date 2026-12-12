# Validated reference artifacts

These files are **contract examples and test fixtures**, not executable game content. The production app and production data must be authored in subsequent tasks. The zero digests and `0.0.0-placeholder` engine version in the run manifest are **deliberate placeholders** and must never be treated as authenticated results.

- `scenario-S01.json`: safe starter scenario with initial inventory.
- `lesson-L01.json`: lesson outline and worked example.
- `question-Q001.json`: objective multiple-choice content with reviewed answer pending.
- `run-manifest-example.json`: schema shape only, **not a real replay**.
- `fixtures/accounting-golden.json`: hand-verified accounting.
- `fixtures/fifo-golden.json`: price-time ordering fixture.

Run `python scripts/verify_examples.py` before implementation.
