# Assessment design and grading contracts

## Supported formats
1. Single-select MCQ (one correct option, feedback per option).
2. Multi-select (complete correct set, explicit partial credit policy).
3. Numeric answer (safe deterministic parser, declared units and tolerance; no expression evaluation).
4. Timed Market Making Decision Challenge (actions against versioned scenario/seed, replay-derived metrics).

## Example schema (illustrative, finalized during TASK-5.1)
```json
{
  "id": "Q-L02-001",
  "version": 1,
  "type": "numerical",
  "skillTags": ["spread"],
  "prompt": "Bid is 99.90 and Ask is 100.10. What is the quoted spread in dollars?",
  "answer": 0.20,
  "tolerance": {"absolute": 0.00001},
  "units": "USD",
  "explanation": "Subtract bid from ask: 100.10 − 99.90 = 0.20."
}
```

## Test lifecycle
Start attempt → choose questions by explicit blueprint → collect answers/actions → submit once → deterministic grade → review feedback → save local mastery. Timed exams never surface answer keys before submit.

## Grading policies
- MCQ: keyed scoring only; numeric tolerance disclosed and tested at boundaries. Reject nonfinite inputs.
- Simulation: distinguish skill dimensions: quote quality, liquidity provision, risk management and normalized economic result vs a documented baseline. Do not rank by P&L alone.
- Mastery: enough evidence per skill, unknown/unattempted separate from failed, transparent recomputation on content changes.
- Explain score with visible evidence and scenario-specific weights; no opaque AI evaluation.

## Question bank coverage target
Minimum 60 distinct validated questions distributed across 8 levels, with both recall and application. Avoid duplicate near-identical questions; verify every numerical key and all distractors.

## Example diagnostic constraints
If event log lacks relevant markouts, display `Not available` instead of guessing. An informed trader’s private signal may be revealed only in post-game explanation when scenario explicitly permits it.
