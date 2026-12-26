# v1 release audit

TASK-9.5.1 to 9.5.4. Evidence that the build deployed from `main` meets every release gate in [RELEASE_GATES.md](./RELEASE_GATES.md) and every row of the [acceptance matrix](./ACCEPTANCE_MATRIX.md). Every result below comes from a command that was run; nothing is estimated. Recorded 2026-12-26 by the execution agent. The release decision and the tag (9.5.5) belong to the owner.

## Runs

| Where | Command | Result |
|---|---|---|
| Local (Windows 11, Node 24) | plan, examples, governance, plan self-tests (58), typecheck, lint | exit 0 |
| Local | `npm run test` | 1435 passed, exit 0 |
| Local | `npm run build` | exit 0 |
| Local | `npm run test:e2e` (Chromium, Pixel 7, iPhone 14, visual baselines) | 107 passed, exit 0 |
| Local | `npm run test:e2e:browsers` (Firefox 155, WebKit 26.6) | 194 passed, 16 skipped, exit 0 |
| Fresh clone of GitHub `main` (TASK-9.1) | every command in [CI.md](./CI.md) | all exit 0 |
| GitHub Actions, Linux | Deploy to GitHub Pages, run 51956981203 (commit babf67d): gates, artifact smoke test, deploy, live smoke test | success |
| Live site, from a local machine | `MMA_SITE_URL=https://m-mashreghi.github.io/Market-Maker-Academy/ npx playwright test e2e/deployed.spec.ts --project=chromium --project=firefox --project=webkit` | 13 passed, 2 skipped, exit 0 |

Skips: the four WebKit-only skips for Playwright's WebKit on Windows (Tab does not move focus; offline reload fails; KNOWN_LIMITATIONS.md 13 and 14), each covered in Chromium and Firefox; `e2e/deployed.spec.ts` and `e2e/capture.spec.ts` skip unless given a site URL or the capture flag. On the live site the two skips are WebKit's keyboard and offline checks.

The live page loads `assets/index-CyGL9q4L.js`, the same bundle file name as the local build of babf67d: the published build is the tested commit.

## Release gates

| Gate | Blocking proof | Evidence | Status |
|---|---|---|---|
| M0 Engineering baseline | Lint, types, tests, build, nested Vite path | Runs above; `e2e/nested-path.spec.ts`; live site under `/Market-Maker-Academy/` | Pass |
| M1 Playable alpha | Deterministic core, FIFO, ledger, end-to-end run | 100 golden replay digests in three engines (`e2e/replay-golden.spec.ts`), ledger and FIFO fixtures (TASK-1.x), guest session end to end in every browser | Pass |
| M2 Academy beta | Content validity, scored exercises, hidden-data checks | 24 lessons, 10 scenarios, 61 questions validated on load and by `scripts/question_lint.py` and `scripts/curriculum_matrix.py`; grader audit; hidden-data reveal tests | Pass |
| M3 Replay beta | Digest equality, fair benchmarking disclosure | Replay verification, golden demo run, benchmark normalization documented (TASK-6.3) | Pass |
| M4 Release candidate | Security, performance, accessibility gates | [RELEASE_CANDIDATE.md](./RELEASE_CANDIDATE.md); axe checks now also pass on Linux fonts (wide-font test added after the first Linux run) | Pass |
| M5 Public v1.0 | Actual URL smoke, license, README, release evidence | Live smoke test above; MIT [LICENSE](../LICENSE); [README](../README.md); this audit and [release notes](./RELEASE_NOTES_v1.0.0.md) | Pass, except the tag (owner decision) |

## Acceptance matrix

| Outcome | Proof | Status |
|---|---|---|
| One-click guest play | "Play free" to a finished debrief with no server, in three engines and on the live site | Pass |
| Accurate two-sided orders and FIFO | Matching, partial-fill, reject and precision fixtures; the hand-calculated accounting and FIFO fixtures are recomputed by `scripts/verify_examples.py` and used by the ledger and order book tests | Pass |
| Deterministic replay | Same versions, seed and actions give identical digests (100 pinned cases per engine; golden demo) | Pass |
| Accurate cash, inventory and equity | Ledger goldens, reservation fixtures, risk limits | Pass |
| Three modes, ten scenarios | All ten playable; 220 scripted runs in [SCENARIO_ACCEPTANCE.md](./SCENARIO_ACCEPTANCE.md); signatures pinned | Pass |
| Eight levels and 24 lessons | [CURRICULUM_AUDIT.md](./CURRICULUM_AUDIT.md), labs on the real engine | Pass |
| At least 60 graded questions | 61 reviewed questions, no answer key rendered | Pass |
| Replay, diagnostic and benchmark | Verified replays, measures, patterns, reference bots | Pass |
| Daily and shareable challenge | UTC seed tests in several time zones, link restore without login | Pass |
| English-only UX and accessible controls | `e2e/english-release.spec.ts`; live English check; keyboard path (local and live); phone, reduced motion, 320 px and 200% text, wide fonts | Pass |
| Offline and local-first | `e2e/offline.spec.ts` and live offline re-entry; export and delete for every data kind; no off-site request | Pass |
| GitHub Pages static publication | Owner made the repository public and enabled Pages; run 51956981203 green | Pass |

## Stop-the-line defects

None found. Financial invariants, replay consistency, hidden-value reveal, delete-all, inert imports, no login or cloud API, and honest result wording are each covered by passing tests.

## 9.5.4 on the live site

`e2e/deployed.spec.ts` against the live URL: every route by deep link and reload with no failed request; a round plays; the security policy and a versioned offline cache are present; every route shows English text only; a keyboard alone goes from "Play free" to the desk, places a quote and plays a round (Chromium, Firefox); after one online visit the site reloads and plays offline (Chromium, Firefox).

## Open items for the owner

- Approve the release: then `package.json` becomes 1.0.0, the home page's "Early development" note is replaced, and the tag `v1.0.0` is created on the commit the live site serves (9.5.5). A GitHub release page is optional and also needs approval.
- Optional repository settings: the labels in [LABELS.md](./LABELS.md) and private vulnerability reporting.
