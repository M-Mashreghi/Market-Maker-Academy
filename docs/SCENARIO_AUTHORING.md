# Authoring a scenario

A playable scenario is one JSON file, `content/scenarios/scenario-SXX.json`, in schema version 2 (`specs/schemas/scenario-v2.schema.json`). Adding a valid file adds a game mode to Play, a card to the Scenarios screen and a target for lessons. The engine does not change.

## What a file contains

| Part | Fields | Used by |
|---|---|---|
| Identity | `id` (`S01` to `S99`), `version`, `modeId` (lower-case letters and digits, used in run links such as `classic-3f9a0c2b7d1e`) | registry, run links, replays |
| Player text | `title`, `summary`, `goal`, `notes` (extra rules), `objectives`, `skillTags`, `difficulty`, `estimatedMinutes` | Play and Scenarios screens |
| Market | `durationVirtualSec`, `asset`, `portfolio`, `agents`, `eventModel`, `scoring`, `revealPolicy` | the engine, unchanged schema v1 fields |
| Events | `fees` (basis points, 0 to 100), `shocks` (time, size, headline, `public` or `private`) | the engine's options |
| Guided review (optional) | `checkpoints` (up to 4: time on a round boundary, title, text) | the practice clock holds there and shows the text |
| Market pace (optional) | `eventModel.regimes` (1 to 6: `fromMs` on whole seconds, `volatilityTicks`; the first starts at 0 with the scenario volatility) | the fair value's random step size changes at each time; listed in the generated rules |
| Chapters (optional) | `chapters` (2 to 6: `fromMs` on round boundaries, the first at 0; `title`) | the debrief scores each chapter separately; chapters add up to the session |
| Study first (optional, used by every shipped scenario) | `prerequisiteLessons` (1 to 4 lesson ids) | links on the Scenarios screen; a test checks every id exists |
| Command delay (optional) | `latencyMs` (100 to 5,000) | every player order and cancel reaches the engine this much later; shown in the rules, the run and the debrief |
| Agent tuning (optional) | per agent group: `halfSpreadTicks` (makers only, 1 to 50), `maxOrderQuantity` (1 to 20) | replaces that type's default parameter for the group |

The rules a player reads (starting cash and units, position limits, fees, session length) are generated from the numbers, so text and engine cannot disagree. Use `notes` only for what the numbers do not say.

## Rules every file must meet

Both validators enforce the same list: `scripts/contract_validator.py` offline (`python scripts/verify_examples.py`) and `src/content/scenarios.ts` when the app starts. A file that fails is not offered; its problems are listed on the Scenarios screen with the field path and the rule.

- The file name is `scenario-<id>.json`; `id` and `modeId` are unique.
- The player starts within the position limit, and starting cash plus inventory value stays a safe integer.
- At least one taker (`noise_taker` or `informed_trader`) exists, so someone can trade with the player; at most 25 agents.
- Shocks have unique ids, are listed in time order, and happen before the session ends.
- The price cannot be pushed to zero: the lowest level the shocks reach stays more than 10 x `volatilityTicks` above 1 tick.
- Hidden information: a private shock needs an informed trader to act on it, and a scenario with informed traders or private shocks must use `reveal_private_after_finish`. Public text (title, summary, goal, notes, objectives) must not mention a private headline. Beginner scenarios have no informed traders or private information.
- Skill tags are unique.
- Checkpoints fall on round boundaries (multiples of 10 seconds), in time order and before the end. Their text is public, and none may fall at or within 10 seconds after a private shock, which would reveal when it happened. Checkpoints only hold the clock in practice play; the timed clock ignores them, and results are identical with or without them.
- A spread override is allowed only for market makers.

## Compatibility guarantees

- **Same inputs, same run.** Scenario `id` and `version`, engine version, seed and the player's actions fully determine a run. Each run records all of them, plus the scenario file's schema version, in its run record.
- **Change means a new version.** Any change to a field the engine reads (market, events, title) requires a higher `version`, because it can change what a seed produces. Player text that the engine does not read (`summary`, `goal`, `notes`, `objectives`, `skillTags`, `estimatedMinutes`) may be edited without a version change.
- **Schema versions.** The app reads schema version 2. A future version 3 will be added next to it with a migration note; version 1 remains the engine's internal scenario shape and the reference example in `examples/scenario-S01.json`.
- **Run links.** A link names the `modeId` and seed. Renaming a `modeId` breaks old links, so do not rename one once released.

## Contributor template

Start from [`docs/templates/scenario-template.json`](./templates/scenario-template.json). It is a complete, valid file (a test checks it), using id `S99` and mode id `mymode` as placeholders. Optional fields you can add are listed in the table above: `checkpoints`, `latencyMs`, `chapters`, `eventModel.regimes`, and per-group agent overrides.

## Checklist for a new scenario

1. Copy the template to `content/scenarios/scenario-SXX.json` with the next free id, and set `modeId`, the text and `prerequisiteLessons` (lessons that exist).
2. Set the market and events; keep `version` at 1 for a new id. A private shock needs an informed trader and `revealPolicy: "reveal_private_after_finish"`.
3. Run `python scripts/verify_examples.py` and `npm run test`. Invalid files are listed on the Scenarios screen with the reason and never become playable.
4. Add a fixture seed and at least two scripted policies to `src/test/scenarioFixtures.ts`, pin them with `UPDATE_GOLDEN=1 npx vitest run src/test/scenario-fixtures.test.ts src/test/qa-seeds.test.ts src/test/scenario-acceptance.test.ts`, and write the instructor walkthrough `docs/scenarios/SXX.md` from the pinned runs (the tests check its tables).
5. Read the new rows of the [acceptance matrix](./SCENARIO_ACCEPTANCE.md): every seed completes, no position passes its limit, and each scripted player loses money on at least one seed. If the scenario makes one fixed recipe always profitable, change it: no scenario may promise profit.
6. Add a balance test for the claim the scenario makes (for example, "reacting to news avoids fills right after a headline on most seeds"), state it in the walkthrough, and keep claims to what the test checks.
7. Check fairness: other traders must not see anything the player could not, and private information may appear only in the debrief reveal.
