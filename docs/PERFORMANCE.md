# Performance baseline and budgets

Contract for TASK-8.5. Tests: `src/test/performance.test.tsx` (simulation, derived data, rendering and display-speed invariance) and `e2e/budgets.spec.ts` (payload and main-thread responsiveness in the real build).

## Measured baseline (8.5.1)

Measured on the development machine (Windows 11, Node 24, Chromium from Playwright) on 2026-12-23. A normal built-in session has 74 to 147 events and 220 to 600 market samples, and a whole session with a scripted player simulates in 30 to 85 ms.

The **10k sample** stretches Classic to 30 minutes at 480 arrivals a minute, with the player cancelling and re-quoting every 10 seconds: 722 events and 17,432 market samples (over 18,000 records, about 15 times the largest built-in session).

| Step | Baseline | Budget (test fails above) |
|---|---|---|
| Simulate the 30-minute sample | 0.75 s total (7.7 s before the engine fix below) | the fastest late round may cost at most 5 times the fastest early round |
| Median 10-second round, first minutes and last minutes | 2.5 ms and 5.9 ms (14 ms and 108 ms before the fix) | as above |
| Slowest single 10-second round | 8 ms | 40 times the median round, at least 2 s |
| Snapshot of the run | under 1 ms | 1 s |
| Event log items (1,540 rows) | 2 ms | 30 s |
| Finish (final result) | 136 ms | 30 s |
| All debrief measures | 17 ms | 30 s |
| First render of fills and event log | 187 ms (jsdom) | 30 s |
| Longest main-thread task while the clock runs (Storm, real browser) | 61 ms | 250 ms |
| Script, compressed | 206 KB | 300 KB |
| Styles, compressed | 4 KB | 24 KB |
| First load (page, script, styles), compressed | 211 KB | 340 KB |

Baselines were measured with the test file running alone. Wall-clock time depends heavily on load (the same simulation took 7.7 s alone and 92 s with the whole suite running on every core), so the simulation check compares the run with itself: a step that grows with the length of the run makes late rounds much slower than early ones and fails, whatever the machine. The other budgets only catch a hang or a gross regression: one gate run on a heavily loaded machine took 5.9 s for a 136 ms step. The baselines in the table are the numbers to compare against. Memory: the whole run is kept in memory by design (it is the replay record); the 10k sample holds about 18,000 small records, a few megabytes, and the event log renders a bounded window of it (below).

## Engine fix: steps no longer slow down as the run grows

The self-relative check found that each engine step got slower as the run went on: every new state copied the whole event log and the set of used order ids, and every player view re-projected all events from the start. A 30-minute run's late rounds cost 7.5 times its early ones. The engine now keeps these as shared append-only structures (`src/core/sim/sharedLog.ts`): each immutable state sees only its own prefix, appending from the newest state extends in place, and appending from an older state copies first, so states that a caller drops never leak into others. The player's projection (visible events, own fills, order sequence numbers) is extended step by step instead of recomputed. Results are unchanged: all 100 golden replay digests, the pinned scenario signatures and the QA seeds still match. The 30-minute sample went from 7.7 s to 0.75 s.

## What was changed (8.5.2, 8.5.5)

- **Event log window:** the log renders the latest 20 rows and grows by pages of 200 on request, instead of rendering every event at once. "Show order" from the fill table widens the window just enough to reach that event. The list of visible items and the newest-first fill rows are memoized, so typing or ticking elsewhere does not rebuild them.
- **Chart:** pointer moves are coalesced to at most one update per animation frame; the text summary is memoized on its data; the price table re-renders only when the samples change, not on every cursor move.
- **Measures** are computed once per finished run on the debrief (memoized on the run), never per frame. The desk clock advances the engine every 200 ms of wall time; nothing is recomputed on animation frames.

## Worker decision (8.5.3)

No Web Worker. A worker is only worth it if a single engine step blocks the page; the slowest 10-second round in the 10k sample is 8 ms in Node, and the longest main-thread task in the browser during the fastest built-in scenario is 61 ms. Moving the engine would add message passing and a second copy of the run state for no visible gain. Revisit if the slowest-round budget is ever exceeded.

## Display speed never changes results

The clock speed only changes how often the page asks the engine to advance. A test plays the same run with 200 ms, 1 s, 10 s and 120 s steps and one player quote at the same market time, and checks that the canonical events and the result digest are identical.
