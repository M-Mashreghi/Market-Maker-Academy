# End-to-end acceptance matrix

| User-observable outcome | Implementation tasks | Required proof before v1 |
|---|---|---|
| One-click guest play | 2.1–2.2, 2.7 | E2E from landing to result without server/API |
| Accurate two-sided orders and FIFO | 1.1–1.4, 2.3 | Matching, partial-fill, reject and precision fixtures |
| Deterministic replay | 1.2, 1.8–1.9, 6.1 | Same versions, seed and actions = identical fill hash |
| Accurate cash, inventory and equity | 1.4, 1.7, 6.2 | Hand-calculated ledger goldens and risk limits |
| Three modes, ten market scenarios | 2.2, 4.1–4.7 | All scenario seeds valid and reference runs pass |
| Eight levels and 24 lessons | 3.1–3.6 | Full content map, math review and interactive examples |
| At least 60 correctly graded questions | 5.1–5.6 | Objective grading fixtures and no answer leak |
| Replay, diagnostic and benchmark | 6.1–6.6 | Same-score replay and supported evidence labels |
| Daily and shareable challenge | 7.1–7.5 | UTC seed consistency and URL restore without login |
| English-only UX and accessible controls | 8.1–8.3 | English copy consistency, keyboard, mobile and reduced-motion tests |
| Offline and local-first | 8.4, 8.6 | Offline after initial load; export/delete; no beacons |
| GitHub Pages static publication | 0.6, 9.1–9.5 | Authorized live deploy and nested-route smoke |

## Hand-calculated accounting fixtures
- Initial cash 10,000.00; inventory zero. Buy **2 × 100.00**, sell **1 × 101.00**, mark remaining one at **99.00**, fees zero. Final cash **9,901.00**; equity **10,000.00**; total P&L **0.00**.
- Resting bids: A (2 units @ 100.00) precedes B (3 units @ 100.00). Incoming market sell 4: fills **A 2, then B 2**; B rests 1.
- No resting asks and market buy 5: zero fills, entire remainder canceled.
- Invalid risk action: cash/inventory/order book unchanged; a typed rejection may be recorded according to the action contract.

These examples are tests to IMPLEMENT, not claims that the product currently exists.

## Added advanced-gate coverage

| User-visible requirement | Supporting tasks | Mandatory proof |
|---|---|---|
| Portfolio reservations safe for simultaneous quotes | 1.7, 1.9, 1.10 | Worst-case reservation and partial-cancel fixture |
| First session teaches the meaning of fills | 2.7, 2.8 | E2E novice walkthrough and event-linked explanation |
| Independent curriculum math review | 3.5, 3.7 | L01–L24 checked example calculations |
| Golden scenario conformance | 4.7, 4.8 | S01–S10 stable reference-seed fixtures |
| Assessment bank with no wrong keys | 5.6, 5.7 | 60+ objective items, manual and automated audits |
| Malformed JSON cannot corrupt session | 6.6, 6.7 | Fuzzed import and digest mismatch cases |
| Daily challenge respects UTC and score honesty | 7.5, 7.6 | Cross-timezone tests, unverified score labels |
| Entire release is English only | 8.1, 8.8 | Automated script scan + manual UI review |
| Contributors can reuse the project | 9.3–9.6 | Actual demo GIF, accurate setup, scenario contribution fixture |
