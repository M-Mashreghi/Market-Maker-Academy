# Known limitations

Published for TASK-8.7.5. Severity: **High** blocks a group of players from a core flow; **Medium** affects a flow but has a workaround; **Low** is cosmetic, rare or affects only testing. None is a stop-the-line defect (RELEASE_GATES.md). Last reviewed 2026-12-23.

## Product

| # | Limitation | Severity | Workaround or note |
|---|---|---|---|
| 1 | The markets are synthetic. Agents, news and prices are a teaching model, not a real market, and nothing here predicts real trading results. | Low (by design) | Stated on every page footer and in the lessons. |
| 2 | Everything is stored only in this browser. Clearing site data, a private window, or the browser evicting storage removes progress, saved runs and history. | Medium | Download a backup on My progress. The app says when the browser refuses storage. |
| 3 | Only the last 20 finished runs are kept. | Low | Download a run file to keep it longer. |
| 4 | Scores, streaks and personal bests are local and can be edited by anyone with the browser's tools; there is no global ranking. | Low (by design) | Shared summaries say "Local, unverified personal result; not a ranking." |
| 5 | The daily challenge changes at 00:00 UTC, which is during the day in some time zones. | Low | The page states the UTC date. |
| 6 | Two quick taps or clicks on "Play one round" count as one, so a double tap never plays two rounds by accident. A player tapping very fast may see fewer rounds than taps. | Low (by design) | Tap again after a moment, or use "Run the clock". |
| 7 | The first visit needs a connection; offline play works only after the app has said "Ready to work offline". | Low | Visit once online. |
| 8 | An update waits until the player presses "Reload to update", so an open tab can run an older version. | Low (by design) | Running sessions are never cut off by an update. |
| 9 | English only. | Low (by design) | Project rule for v1; dollar amounts and times use one fixed format whatever the browser language (tested with a German browser). |
| 10 | The simulation runs on the page's main thread. On very slow devices the 200 ms clock tick can feel uneven during busy scenarios. | Low | Measured longest task 61 ms on a desktop (PERFORMANCE.md); use "Play one round" for exact steps. |
| 11 | GitHub Pages cannot send security headers, so `frame-ancestors`, `X-Content-Type-Options` and `Referrer-Policy` are not set there; the content security policy ships as a meta tag. | Low | SECURITY_AND_PRIVACY.md lists the headers for a host that can set them. |

## Browser coverage

| # | Limitation | Severity | Workaround or note |
|---|---|---|---|
| 12 | Automated tests cover Chromium, Firefox and WebKit as shipped with Playwright 1.63 on Windows, plus a Pixel 7 (Chromium) and an iPhone 14 profile (WebKit). They are not real Safari on macOS or iOS, nor Chrome on Android. | Medium | Manual check on real Apple devices is recommended before a public announcement (TASK-9.5). |
| 13 | Playwright's WebKit for Windows does not move focus with the Tab key at all, so the Tab-order tests (skip link, navigation order, the keyboard-only session) run in Chromium and Firefox only. Keyboard activation (Enter, Space, arrow keys) is still tested in WebKit. | Low (testing only) | Real Safari needs "Press Tab to highlight each item" or Option+Tab to reach links, as on every site. |
| 14 | Playwright's WebKit for Windows fails any page reload while emulating offline, so the offline reload test runs in Chromium and Firefox only. | Low (testing only) | The service worker and cache contract are unit-tested independently of the browser. |
| 15 | Native radio buttons wrap around at the ends of a group with the arrow keys in Chromium and Firefox but stop at the ends in WebKit. | Low | Standard browser behavior; every option is still reachable. |
| 16 | Visual regression baselines exist for Chromium on Windows only, and `e2e/visual.spec.ts` is skipped elsewhere, so CI on Linux runs no screenshot comparison. | Low (testing only) | Record Linux baselines from a CI artifact and enable the spec on Linux. |

## Issue triage

No issue tracker could be read from the development machine during this review (the GitHub CLI is not installed and the repository's issues were not fetched). Triage covered the project's own records instead: every `[-]` task, blocker and open question in `docs/TASKS.md` and `docs/HANDOFF.md`, and the failures found while running the suites in three browsers for TASK-8.7. Every finding is fixed or listed above. Issues opened on GitHub after this date should be triaged against this table.
