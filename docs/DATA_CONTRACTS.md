# Core data contracts and versioning policy

## Reference schema artifacts

- [Scenario v1](../specs/schemas/scenario-v1.schema.json)
- [Lesson v1](../specs/schemas/lesson-v1.schema.json) and [Lesson v2](../specs/schemas/lesson-v2.schema.json)
- [Course v1](../specs/schemas/course-v1.schema.json)
- [Glossary v1](../specs/schemas/glossary-v1.schema.json)
- [Question v1](../specs/schemas/question-v1.schema.json), [Question v2](../specs/schemas/question-v2.schema.json)
- [Run manifest v1](../specs/schemas/run-manifest-v1.schema.json)
- [Reference examples](../examples/README.md)

The schema files are contracts. The standard-library reference validator `scripts/contract_validator.py` (run by `python scripts/verify_examples.py`) enforces them for the examples and fixtures; the TypeScript runtime import validator (TASK-6.7 and content tasks) must reject everything it rejects. Schema major versions and engine versions must be pinned for replay compatibility.

## Schema v1 and version compatibility

**Versions.** Every contract file carries `schemaVersion` (an integer). It identifies the *shape* of the file. Content files additionally carry `version`, the *content revision* of that scenario or lesson; a run manifest pins `scenarioId` + `scenarioVersion` + `engineVersion` + `seed`.

| Kind | File name prefix | Supported `schemaVersion` | Schema |
|---|---|---|---|
| Scenario | `scenario-` | 1 | [scenario-v1](../specs/schemas/scenario-v1.schema.json) |
| Lesson | `lesson-` | 1, 2 | [lesson-v1](../specs/schemas/lesson-v1.schema.json), [lesson-v2](../specs/schemas/lesson-v2.schema.json) |
| Course | `course-` | 1 | [course-v1](../specs/schemas/course-v1.schema.json) |
| Glossary | `glossary-` | 1 | [glossary-v1](../specs/schemas/glossary-v1.schema.json) |
| Question | `question-` | 1, 2 | [question-v1](../specs/schemas/question-v1.schema.json), [question-v2](../specs/schemas/question-v2.schema.json) |
| Run manifest | `run-manifest-` | 1 | [run-manifest-v1](../specs/schemas/run-manifest-v1.schema.json) |

**Compatibility rules.**

1. Readers accept only the `schemaVersion` values they list as supported. An unknown (for example newer) version is rejected with a message naming the supported versions; readers never guess at a best-effort parse.
2. All v1 objects use `additionalProperties: false`. Therefore **any** new field, removed field, renamed field, narrowed range or changed meaning is a new schema version. There are no silent "minor" changes within v1.
3. A new version keeps the previous schema file and adds an explicit, pure, tested migration `vN -> vN+1`. Old saved files are migrated on read, never rewritten silently.
4. Changing scenario behaviour without changing its shape bumps the scenario's `version`, not `schemaVersion`. Replay refuses a manifest whose `scenarioVersion` or `engineVersion` does not match what is loaded.
5. Schema files use only this JSON Schema 2020-12 subset: `type` (object, array, integer, boolean, string), `const`, `enum`, `required`, `properties`, `additionalProperties: false`, `items`, `minItems`, `maxItems`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, plus annotations `$schema`, `$id`, `title`, `description`. The validator **fails closed**: any other keyword is a schema error, so a constraint can never be silently ignored.

**Bounded-data rules (all imports).** At most 256 KiB per file and 32 levels of nesting; no duplicate object keys; no `NaN` or `Infinity`; integers must be JSON integers (`100`, not `100.0`) within +/-(2^53 - 1); every string pattern is anchored.

**Semantic rules beyond the schema.** Scenario `initialInventory <= maxAbsInventory` and initial cash plus inventory value is a safe integer. Question option ids are unique, every `correctIds` entry is an option id, `single_select` has exactly one correct id. Question v2 (TASK-5.1, used by all shipped questions) adds `version`, `difficulty`, `assesses` (`knowledge` or `application`, TASK-5.6), optional `categories` (1 to 3 of `calculation`, `market_event`, `risk_misconception`, TASK-5.6), optional `hints` (1 to 3) and two types: `numeric` (`answer` with `value`, `tolerance`, `unit`) and `action` (`action.book` with bids falling and asks rising, best bid below best ask, and `action.expect`: order kind, side, quantity range, and a price range for limit orders only). Each type carries exactly its own key (no missing key, no key of another type); option texts are unique; a `multi_select` keeps at least one wrong option; ranges must leave at least one correct answer. The app grades in `src/content/grading.ts`: views render a `PublicQuestion` without key, explanation or expected order, and each answer becomes a frozen attempt snapshot with the question id and version. In a static app the key still ships in the bundle; the split keeps it out of rendering, stored attempts and exports, it does not make it secret. Grading is deterministic (TASK-5.2): a numeric `answer` may add `relativeTolerance` (a fraction above 0 and at most 0.5 of |value|; the wider of the two tolerances applies, both inclusive); `unit` is lower-case letters or `%`, and a typed answer may end with that unit or its singular, while any other unit is refused as the wrong unit. Typed numbers accept an optional minus, digits, one decimal point and correct thousands groups only; exponents, hex, `Infinity`, `NaN` and magnitudes above 1e12 are refused, and nothing is passed to `eval`. Choice questions earn partial credit: each right option chosen +1, each wrong option chosen -1, divided by the number of right options and floored at 0; only a fully right answer counts as correct in progress. Attempt snapshots carry `score` (0 to 1), and grading returns per-option feedback and specific lines (too high or low, sign or factor-of-ten slips, which part of an order is wrong). Lesson `checkQuestionIds` are unique. Run-manifest `seq` is gap-free from 0 and `virtualTimestamp` never decreases. Cross-file: a lesson's `exercise.scenarioId` and `checkQuestionIds` exist and those questions point back to the lesson; a question's `lessonId` exists; a manifest's `scenarioId`/`scenarioVersion` match a scenario file.

**Academy content (TASK-3.1).** The academy ships as files under `content/`: one `course-*.json` (levels 1 to 8 in order, each with its lesson ids), one `glossary-*.json` (concepts), `lessons/lesson-L*.json` (schema v2) and `questions/question-Q*.json`. Lesson v2 adds `summary`, `estimatedMinutes`, `prerequisites`, `skillTags`, `glossaryTerms`, `practice` (one scenario to play) and typed blocks: `introduction`, `explanation`, `worked_example`, `warning` (text), `formula` (expression, variables with units, text) and `lab` (an interactive example: `quote_spread`, `order_trace`, `expected_value` or `market_sandbox`, each with its own required parameters; `order_trace` may also set `limitTicks` to start as a limit order and `book` to `levels` or `queue`). Every lesson needs at least one lab. Block text uses a small markup (paragraphs, `- ` lists, `**bold**`, `*emphasis*`, `` `code` ``, `[[term]]`, `[[term|label]]`): no HTML and no links. Cross-file: every lesson is listed once in the course under its own level, prerequisites exist and come earlier, glossary terms and term links exist, check questions exist and point back. The app validates the same rules at startup (`src/content/schema.ts`, `academy.ts`) and also checks that practice and lab scenarios are playable; invalid content is shown as a list of problems, never rendered. Lesson v1 stays readable by the offline validator for the reference example only; there is no v1 to v2 migration because no v1 lesson was ever shipped in the app.

**Error messages** name the file, the JSON path, the expectation and what was found, e.g. `scenario-S01-fractional-ticks.json: $.asset.initialMidTicks: expected integer, found number 100.5`.

**Golden fixtures** in `examples/fixtures/` (`accounting-*`, `fifo-*`) are recomputed independently by the validator from inputs, never trusted from their `expected` fields. **Negative fixtures** in `examples/invalid/` must each fail with the message fragment recorded in `examples/invalid/expected-errors.json`; a tampered file that passes is itself a failure.

## Replay record v1 (TASK-6.1)

A finished run is replayed from a **replay record** (`src/features/replay/replayRecord.ts`): `schemaVersion` 1, `runId`, `modeId`, `scenarioId`, `scenarioVersion`, `engineVersion`, `seed`, `actionLog` (the engine's normalized `ActionRecord`s with `tapeCursor`), `endedAtMs`, `endTapeCursor` and the three digests `initialStateDigest`, `finalEventDigest`, `finalResultDigest`. No derived value (events, P&L, fills) is stored as truth. `serializeRecord` writes canonical JSON (sorted keys, no whitespace), so equal records give byte-identical text whatever their key order. `parseRecord` accepts text or parsed JSON and refuses, with the field named: more than 2 MiB, invalid JSON, unknown or missing properties, another schema version, ids outside `[A-Za-z0-9_-]{1,64}`, non-hex digests, more than 50,000 actions, gaps in `seq`, unknown action kinds, timestamps or tape cursors that go backwards, payload fields that are not short scalars, and an end before the last action. A record that parses is then re-simulated by `replayTimeline` (core, the same tape positions as `replayRun`) and accepted only if all three digests match; a different scenario version or engine version is refused with both versions named. The replay viewer shows only player-visible frames. Since TASK-6.6 records are saved across reloads and can be exported and imported (see "Saved runs and run files").

## TypeScript domain contracts

The compile-time contracts for prices, quantities, cash, orders, fills, quotes, portfolios, scenarios, events, rejection codes and the engine API live in `src/core/types/` and are specified in [ADR-0007](./DECISIONS/ADR-0007.md). `ScenarioDefinition` mirrors the scenario JSON schema and `PlayerAction['kind']` mirrors the run-manifest action kinds; `src/core/types/contracts.test.ts` fails if they drift.

## Run manifest example

```json
{
  "schemaVersion": 1,
  "engineVersion": "0.0.0-placeholder",
  "scenarioId": "S01",
  "scenarioVersion": 1,
  "seed": "example-seed-0001",
  "initialStateDigest": "0000000000000000000000000000000000000000000000000000000000000000",
  "finalEventDigest": "0000000000000000000000000000000000000000000000000000000000000000",
  "finalResultDigest": "0000000000000000000000000000000000000000000000000000000000000000",
  "actionLog": [
    {"seq": 0, "virtualTimestamp": 0, "kind": "advance", "payload": {}}
  ]
}
```

The all-zero digests above are **placeholders, not authentic replay hashes**. A real implementation must compute them from canonicalized events and final state.

## Domain invariants

- Prices in positive integer ticks, quantities positive integer units, cash in safe integer minor currency units.
- Every fill records maker, taker, quantity, resting price and virtual timestamp; cash movement and fee entries reconcile with fill events.
- Pre-trade reservations account for outstanding bid and ask exposure. Rejected commands never mutate holdings.
- Core PRNG and event queue are deterministic under pinned version, seed and ordered action log.
- Public DTO excludes private signals and latent synthetic fair value before legitimate reveal.

## Storage and imports

**Playable scenarios (TASK-4.1).** Each playable scenario is `content/scenarios/scenario-SXX.json` in scenario schema v2: the schema v1 engine fields plus `modeId`, player text (`summary`, `goal`, `notes`, `objectives`, `skillTags`, `estimatedMinutes`), `fees` and `shocks`. Both validators apply the same cross-field rules (limits, takers, shock timing and price floor, hidden-information rules). The app builds its game modes from the valid files; invalid files are listed, not played. Rules shown to players are generated from the numbers. Run metadata records the scenario id, version, file schema version, engine version and seed. Optional fields (TASK-4.4): `checkpoints` for guided review stops, and per agent group `halfSpreadTicks` (makers) and `maxOrderQuantity`, which are also accepted by the engine's scenario v1 shape; absent fields keep the type defaults, so existing scenarios and replay digests are unchanged. Optional `eventModel.regimes` (TASK-4.6, scenario v1 and v2; the engine switches fair-value volatility at each `fromMs`, and scenarios without it keep their digests), `chapters` and `prerequisiteLessons` (scenario v2 only, presentation). Optional `latencyMs` (TASK-4.5.2, scenario v2 only) delays player commands in the game adapter; the engine scenario and run records are unchanged, since the engine records each command when it arrives. Authoring and compatibility: `docs/SCENARIO_AUTHORING.md`. After a finished run of a scenario with `reveal_private_after_finish`, the debrief receives a separate reveal DTO (`RunReveal`: hidden value path, private headlines, counterparty type and hidden value per player fill); it is never part of the player view.

**Learning progress (TASK-3.6).** Saved in IndexedDB database `market-maker-academy`, store `records`, key `progress`, as `{ schemaVersion: 1, lessons: { [lessonId]: { seen: number[], sectionCount, completed } }, attempts: { [questionId]: { attempts, correct, lastCorrect } } }`. It holds no timestamps, names or identifiers. On load the record is validated with bounds (500 lessons, 5,000 questions, 200 sections, counts consistent); a damaged record or one with another `schemaVersion` is left untouched, progress for the tab is kept in memory and the screen says so, and reset deletes it. When a newer app version changes a lesson's section count, its reading marks restart but `completed` is kept. If the browser refuses IndexedDB, progress lives in memory for the tab. Export writes the same record as a JSON file; nothing is uploaded. Since TASK-5.3 the record may also hold `quizzes: { [quizId]: { attempts, bestPercent, lastPercent } }` (quiz ids such as `level-4`, percentages 0 to 100 with last never above best, at most 200 quizzes); a record without `quizzes` reads as no quizzes, so the field is additive within version 1. A submitted quiz adds one attempt per answered question to `attempts`; unanswered questions are not recorded there. Timed decision exams (TASK-5.4) save their score out of 100, rounded, in the same `quizzes` map under their exam id (`decision-inventory`, `decision-news`).

**Saved runs and run files (TASK-6.6).** Every finished run is saved as its replay record in the same database, key `runs`, as `{ schemaVersion: 1, records: ReplayRecord[] }`, newest first, at most 20, one per run id. Only records are stored; a saved run is shown only after re-simulation with every digest matching (the debrief then says it was rebuilt, and path measures use one-second steps). On load each record is validated and damaged entries are skipped and counted; a value with another `schemaVersion` is left untouched and runs are kept in memory for the tab. When a write is refused (quota), the newer half is kept and the write retried once; if that fails too, runs live in memory for the tab and the screen says so. My progress lists saved runs with Debrief, Replay, Download and Delete, and offers "Download all saved runs" and "Delete all saved runs" (with confirmation).

A **run file** is `{ format: "market-maker-academy-run", formatVersion: 1, checksum, record }` where `checksum` is the SHA-256 of the record's canonical JSON; a bundle is `{ format: "market-maker-academy-runs", formatVersion: 1, runs: RunFile[] }` with at most 20 runs. Import (`src/features/runs/runFile.ts`) checks, in order: file size at most 4 MiB before reading; JSON syntax; format name and version (newer versions refused, not guessed); migration of a bare replay record v1 (the TASK-6.1 shape) into a run file; no unknown fields; the record schema (`parseRecord`, each record at most 2 MiB); the checksum; and finally re-simulation with all digests matching. Only then is the run saved. Every refusal names the reason; nothing is saved from a refused file.

**Run file versions and import hardening (TASK-6.7).** `formatVersion` is a whole number (the major version, minor 0) or "major.minor" text. Policy: a newer major is refused (its meaning may have changed); an older major is read only through a tested upgrade step (today: a bare replay record v1 is wrapped as 1.0); the same major with a newer minor is read, and its extra top-level fields are ignored and reported, because minors may only add optional fields and the record schema never changes within a major; at a known minor, unknown fields are refused. Before parsing, the file must be at most 4 MiB in UTF-8 bytes, nested at most 8 levels, and contain no number with more than 15 significant digits (a JavaScript number would silently change it, as with 9007199254740993); fractional numbers are allowed in action payloads because the engine logs refused commands with their exact values and refuses them again on replay. While validating: at most 50,000 actions, ids at most 64 characters, seeds at most 256, payload text at most 64, numbers within the safe-integer range, timestamps and tape positions that never go backwards, an end no earlier than the last action's time and tape position, and (at replay) an end no later than the scenario's session. Files carry no totals: P&L, score or fills inside a record are refused as unknown properties, and every number shown comes from re-simulation. A failed replay names the first digest that differs (starting state, events, or final result). Imports are parsed with `JSON.parse` only; nothing in a file is executed, and a refused import writes nothing, so other saved runs and learning progress are untouched. The tests in `src/features/runs/importHardening.test.ts` include deterministic fuzzing of the ordered action log and of file bytes.

**Daily challenge and run history (TASK-7.1).** The daily challenge is a pure function of a UTC calendar day (`src/features/daily/daily.ts`): with H = SHA-256 hex of `mma-daily/v1/<YYYY-MM-DD>`, the scenario is `DAILY_CATALOG.modes[parseInt(H[6..14], 16) mod 10]` and the seed is `d` + `YYYYMMDD` + `H[0..6]`; the id is `daily-v1-<day>`, open from 00:00 UTC to the next 00:00 UTC, then a past challenge (still playable, never deleted). The catalog pins each scenario's version; a test fails if a shipped scenario version changes without a new catalog version. Days run from 2026-01-01 to 2099-12-31. The app reads the device clock only to choose the day. Every finished run adds a summary to IndexedDB key `history` (`{ schemaVersion: 1, runs: RunSummary[] }`, newest first, at most 1,000): run id, mode, scenario id and version, engine version, seed, P&L, fills, fees, end time, largest position change, refused orders, the UTC day it finished on the device, its daily day (if the run id is exactly that day's daily run) and its result digest. Summaries come from the engine's result when the run finishes, never from imported files; damaged entries are skipped.

Local IndexedDB holds optional completed runs, actions, preferences and mastery. All data must be exportable/deletable; handle denied quota and migrations gracefully. Imports are bounded data, not executable code. Validate schema, size and internal references, and recompute financial totals rather than trusting imported claims.

## Shareability and trust

Share codes encode scenario version, explicit seed and challenge day when applicable, not private progress or secret market tape. Browser-only personal scores are self-reported and unverifiable globally. See [REPLAY_PROTOCOL.md](./REPLAY_PROTOCOL.md).
