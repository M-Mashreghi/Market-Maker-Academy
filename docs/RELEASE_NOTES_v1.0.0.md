# Market Maker Academy 1.0.0: release notes

**Status: proposed.** These notes describe the build deployed from `main` at <https://m-mashreghi.github.io/Market-Maker-Academy/>. The version is tagged `v1.0.0` only after the owner approves the release (TASK-9.5.5); until then `package.json` stays at 0.1.0.

## What it is

A free, open-source browser game that teaches market making. You quote a bid and an ask, simulated traders fill your orders in a real price-time order book, and a debrief explains what happened. No account, no server, no tracking and no real money. MIT licensed.

## In this release

- **Play**: 10 scenarios (Classic, Tight or Wide?, Inventory Trap, Informed Traders, Breaking News, Liquidity Drought, Rival Market Maker, Latency Challenge, Volatility Storm and the three-chapter Multi-Regime Tournament), in 2-minute sessions of 10-second rounds. Real fills only: price-time priority, partial fills, cancels, reservations, fees and risk limits, with integer prices and cents.
- **Learn**: 24 lessons in 8 levels with interactive labs that run the real engine; saved reading progress and check questions.
- **Test yourself**: 61 reviewed questions, eight level quizzes, two timed decision exams scored by replay, and per-skill mastery.
- **Review**: a debrief that splits profit or loss into spread earned and units held, performance and risk measures with definitions, comparison with reference bots, patterns with lesson links, and a verified replay with scrub, speed and jump-to-fill.
- **Return**: a daily challenge (same market for everyone each UTC day), challenge links, local history, personal bests and streaks, honest sharing (text and image), and one-file backup and restore.
- **Your data stays with you**: IndexedDB in your browser only, export and delete for every kind of data, and "Delete all data in this browser" in Settings.
- **Works everywhere it was tested**: Chromium, Firefox and WebKit on desktop and phone sizes, keyboard-only and screen-reader friendly, reduced motion, dark mode, offline after the first visit.
- **Community content**: import a scenario file, review it, and play it in your tab; contribution guides for scenarios, lessons and questions.

## Golden demo

`examples/demo/mma-run-classic-demo00v1.json` is a run of Classic with seed `demo00v1`, played by a fixed reference policy (2 ticks either side, 1 unit, requote every 10 seconds): 33 actions, 14 fills, a final result of -$0.78. Import it under My progress → Saved runs and open its replay; the app re-simulates it and shows that every digest matches. `src/test/golden-demo.test.ts` pins it.

![Replay of the golden demo run, verified against its recorded digests](./media/replay.png)

## Versions in this build

App 0.1.0 (1.0.0 when tagged), engine 0.3.0, scenario schema 2, run file format 1.1. See [VERSIONING.md](./VERSIONING.md).

## Known limitations

The full list with severity is in [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md). The ones most players will notice:

- The markets are a teaching model, not a real market, and nothing here is investment advice.
- Everything is stored in this browser only; clearing site data deletes it, so download backups you want to keep.
- Scores are local and editable, so nothing is a verified ranking.
- English only.
- The first visit needs a connection; offline play works after "Ready to work offline".
- GitHub Pages cannot send security headers; the content security policy ships as a meta tag.

## Upgrading

This is the first release; there is nothing to migrate. Later releases follow [VERSIONING.md](./VERSIONING.md): a release that would break saved runs, links or backups is a major version and says so here.
