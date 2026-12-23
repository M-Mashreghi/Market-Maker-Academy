# Performance baseline and budgets

Contract for TASK-8.5. Tests: `src/test/performance.test.tsx` (simulation, derived data, rendering and display-speed invariance) and `e2e/budgets.spec.ts` (payload and main-thread responsiveness in the real build).

## Measured baseline (8.5.1)

Measured on the development machine (Windows 11, Node 24, Chromium from Playwright) on 2026-12-23. A normal built-in session has 74 to 147 events and 220 to 600 market samples, and a whole session with a scripted player simulates in 30 to 85 ms.

The **10k sample** stretches Classic to 30 minutes at 480 arrivals a minute, with the player cancelling and re-quoting every 10 seconds: 722 events and 17,432 market samples (over 18,000 records, about 15 times the largest built-in session).

| Step | Baseline | Budget (test fails above) |
|---|---|---|
| Simulate the 30-minute sample | 7.7 s total (20.8 s with the whole suite running in parallel) | 60 s |
| Slowest single 10-second round | 132 ms | 1.5 s |
| Snapshot of the run | under 1 ms | 200 ms |
| Event log items (1,540 rows) | 3 ms | 3 s |
| Finish (final result) | 153 ms | 5 s |
| All debrief measures | 10 ms | 5 s |
| First render of fills and event log | 189 ms (jsdom) | 8 s |
| Longest main-thread task while the clock runs (Storm, real browser) | 61 ms | 250 ms |
| Script, compressed | 206 KB | 300 KB |
| Styles, compressed | 4 KB | 24 KB |
| First load (page, script, styles), compressed | 211 KB | 340 KB |

Baselines were measured with the test file running alone. Budgets are several times the baseline so a slower machine, or this machine running the whole suite on every core, passes, while an accidental change that grows work with the square of the run length fails. Memory: the whole run is kept in memory by design (it is the replay record); the 10k sample holds about 18,000 small records, a few megabytes, and the event log renders a bounded window of it (below).

## What was changed (8.5.2, 8.5.5)

- **Event log window:** the log renders the latest 20 rows and grows by pages of 200 on request, instead of rendering every event at once. "Show order" from the fill table widens the window just enough to reach that event. The list of visible items and the newest-first fill rows are memoized, so typing or ticking elsewhere does not rebuild them.
- **Chart:** pointer moves are coalesced to at most one update per animation frame; the text summary is memoized on its data; the price table re-renders only when the samples change, not on every cursor move.
- **Measures** are computed once per finished run on the debrief (memoized on the run), never per frame. The desk clock advances the engine every 200 ms of wall time; nothing is recomputed on animation frames.

## Worker decision (8.5.3)

No Web Worker. A worker is only worth it if a single engine step blocks the page; the slowest 10-second round in the 10k sample is 132 ms in Node, and the longest main-thread task in the browser during the fastest built-in scenario is 61 ms. Moving the engine would add message passing and a second copy of the run state for no visible gain. Revisit if the slowest-round budget is ever exceeded.

## Display speed never changes results

The clock speed only changes how often the page asks the engine to advance. A test plays the same run with 200 ms, 1 s, 10 s and 120 s steps and one player quote at the same market time, and checks that the canonical events and the result digest are identical.
