# Versioning and breaking changes

TASK-9.4.5. Several version numbers exist because several things must stay replayable. Each has one owner and one rule.

| Version | Where | Changes when | Effect on old data |
|---|---|---|---|
| App version | `package.json` `version` | Every release; [semantic versioning](https://semver.org/) | None by itself |
| Engine version | `ENGINE_VERSION` in `src/core/sim/run.ts` | Any change to what a seed and actions produce: matching, agents, fees, risk rules, rejection messages, event shapes | Saved runs and run files from the old engine are refused with both versions named |
| Scenario `version` | each `content/scenarios/*.json` | Any change to a field the engine reads (market, events, title); see [SCENARIO_AUTHORING.md](./SCENARIO_AUTHORING.md) | Runs of the old version are refused; links still open the current version |
| Lesson and question `version` | each `content/lessons/*.json`, `content/questions/*.json` | A change in meaning, answer or grading | Saved attempts keep the id and version they were graded against |
| `schemaVersion` | every content, run and backup file | Any change to a file's shape | Readers accept only listed versions; a new version adds a tested migration ([DATA_CONTRACTS.md](./DATA_CONTRACTS.md)) |
| Storage version | IndexedDB database version (`src/storage/backend.ts`, now 1) and each record's format version | A change to stored records | A pure, tested upgrade on read; never a silent wipe |

## App versions

- **Patch** (1.0.x): fixes, wording, accessibility and performance changes that keep every engine, scenario and schema version.
- **Minor** (1.x.0): new scenarios, lessons, questions, screens or settings; existing saved data, run files and links keep working.
- **Major** (x.0.0): anything that makes existing run files, links, backups or saved progress stop working or mean something else. An engine version change is a minor release only if nothing the player saved is lost; otherwise it is major.

Versions below 1.0.0 (the current `0.1.0`) may break between minor versions; the first public release resets the promise at 1.0.0.

## A breaking change must

1. Bump the right version above, and the app's major version.
2. Say in [CHANGELOG.md](./CHANGELOG.md) what stops working and what a player can do (for example, "export your saved runs before updating" or "old challenge links open the new version").
3. Keep the old reader where it is cheap: schema migrations are kept, not replaced.
4. Update the golden fixtures on purpose (`UPDATE_GOLDEN=1`), with the reason in the commit message.
5. Never rename a released `modeId` or reuse a scenario, lesson or question id for different content.

Run links (`#/play/<modeId>-<seed>`) and daily challenges carry no version: they open the current scenario. That is why scenario changes that alter play need a version bump and a changelog note, so players know an old link now plays a different market.
