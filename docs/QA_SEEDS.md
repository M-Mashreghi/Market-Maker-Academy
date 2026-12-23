# QA seeds

Three stable seeds for every registered scenario (TASK-4.6.4). Open a run link on any build with the same engine version (0.3.0) and scenario version, and you get exactly the same market: the same customer orders, other traders and news at the same times. The first seed of each scenario is the one used in its instructor walkthrough in `docs/scenarios/`.

`src/test/qa-seeds.test.ts` checks that a no-action run on each seed still produces the pinned digests in `src/test/qa-seeds.json`, and that a simple quoting player completes every seed from start to finish. If a change to the engine or a scenario changes a digest, that is a deliberate version change: bump the scenario or engine version, regenerate with `UPDATE_GOLDEN=1 npx vitest run src/test/qa-seeds.test.ts`, and say so in the change log.

Scenario versions: S01 Classic (version 2), S02 Tight or Wide? (version 1), S03 Inventory Trap (version 1), S04 Informed Traders (version 3), S05 Breaking News (version 1), S06 Liquidity Drought (version 1), S07 Rival Market Maker (version 1), S08 Latency Challenge (version 1), S09 Volatility Storm (version 2), S10 Multi-Regime Tournament (version 1).

| Scenario | Seed | Run link | Event digest (no action) |
|---|---|---|---|
| S01 | `firstquote` | `#/play/classic-firstquote` | `637a92646032a870…` |
| S01 | `qas01seed1` | `#/play/classic-qas01seed1` | `9bfab0d704bc00ca…` |
| S01 | `qas01seed2` | `#/play/classic-qas01seed2` | `a0eb9086f9a0b232…` |
| S02 | `tightorwide` | `#/play/tightwide-tightorwide` | `e04b50611abffdbb…` |
| S02 | `qas02seed1` | `#/play/tightwide-qas02seed1` | `95edad7f159dccd9…` |
| S02 | `qas02seed2` | `#/play/tightwide-qas02seed2` | `0fcd92121cba6bee…` |
| S03 | `inventorytrap` | `#/play/inventory-inventorytrap` | `3b1db83002671bef…` |
| S03 | `qas03seed1` | `#/play/inventory-qas03seed1` | `54791328febf20d0…` |
| S03 | `qas03seed2` | `#/play/inventory-qas03seed2` | `6715091bd8bb239f…` |
| S04 | `informedflow` | `#/play/informed-informedflow` | `6271fd9c6dad2b76…` |
| S04 | `qas04seed1` | `#/play/informed-qas04seed1` | `c3f075540e24472e…` |
| S04 | `qas04seed2` | `#/play/informed-qas04seed2` | `a9c7a5bed3ae9193…` |
| S05 | `breakingnews` | `#/play/news-breakingnews` | `f14997f8bbbd994a…` |
| S05 | `qas05seed1` | `#/play/news-qas05seed1` | `5b5df8f40f87e58d…` |
| S05 | `qas05seed2` | `#/play/news-qas05seed2` | `15b240bb5488603f…` |
| S06 | `thinmarket` | `#/play/drought-thinmarket` | `fdc1afeeae0b66b9…` |
| S06 | `qas06seed1` | `#/play/drought-qas06seed1` | `b9d4821e0c68afa2…` |
| S06 | `qas06seed2` | `#/play/drought-qas06seed2` | `e93a41a63f992ac7…` |
| S07 | `rivalmaker` | `#/play/rival-rivalmaker` | `48fbab340e9bd4d1…` |
| S07 | `qas07seed1` | `#/play/rival-qas07seed1` | `f775d13f38fae05e…` |
| S07 | `qas07seed2` | `#/play/rival-qas07seed2` | `83c1d7b8b0fd0ca6…` |
| S08 | `slowlink` | `#/play/latency-slowlink` | `1107da1a8f4d0841…` |
| S08 | `qas08seed1` | `#/play/latency-qas08seed1` | `7304e96482cada19…` |
| S08 | `qas08seed2` | `#/play/latency-qas08seed2` | `c87b7cb892dd6fe2…` |
| S09 | `stormfront` | `#/play/storm-stormfront` | `e0fcadf5aa64d5bb…` |
| S09 | `qas09seed1` | `#/play/storm-qas09seed1` | `c077af5c37882a4c…` |
| S09 | `qas09seed2` | `#/play/storm-qas09seed2` | `c9aceae4cca45642…` |
| S10 | `tournament` | `#/play/tournament-tournament` | `9988fe106bfb9389…` |
| S10 | `qas10seed1` | `#/play/tournament-qas10seed1` | `c7300713ea4e37a4…` |
| S10 | `qas10seed2` | `#/play/tournament-qas10seed2` | `b847049fe4519981…` |

How to use them in manual QA: open the app, paste the run link after the site address, and play. Because your own orders change which orders execute, two testers get the same market only while they take the same actions; the no-action digest is the shared reference.
