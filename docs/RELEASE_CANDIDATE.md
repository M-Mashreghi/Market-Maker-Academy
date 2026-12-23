# v1.0 release candidate checklist (M4)

TASK-8.7. This checklist records the evidence that the build on `main` meets the M4 gate in RELEASE_GATES.md. It is signed by the execution agent from test results on the development machine; it is not a public release. Publishing (Pages, a tag, a public announcement) is M5, which needs the owner's decision (TASK-9.2 and 9.5).

Recorded 2026-12-23 on Windows 11, Node 24, Playwright 1.63 (Chromium, Firefox 155, WebKit 26.6).

## Commands and results

| Command | What it covers | Result |
|---|---|---|
| `npm run typecheck`, `npm run lint` | Strict TypeScript, lint rules | exit 0 |
| `npm run test` | Engine, content, grading, storage, security, performance and screen tests (Vitest) | see the TASK-8.7 log |
| `npm run build` | Static build with service worker and content security policy | exit 0 |
| `npm run test:e2e` | Every browser suite in Chromium, plus taps on a Pixel 7 (Chromium) and an iPhone 14 profile (WebKit), plus visual baselines | see the TASK-8.7 log |
| `npm run test:e2e:browsers` | Every browser suite in Firefox and WebKit | 184 passed, 4 skipped, exit 0 |
| `python scripts/check_plan.py`, `python scripts/verify_examples.py` | Plan and examples | exit 0 |

The four skipped tests are WebKit-only skips for test-browser limits (KNOWN_LIMITATIONS.md 13 and 14): three Tab-order walks and the offline reload. Each runs in Chromium and Firefox.

## Gate items

| Item | Evidence | Status |
|---|---|---|
| Core flows in three browser engines (8.7.1) | Home, play, quote, rounds, end, debrief, replay, academy and labs, quizzes and exams, daily challenge, saved runs, sharing, settings: the whole suite in Chromium, Firefox and WebKit | Pass |
| Touch and keyboard, small and large screens (8.7.2) | `e2e/touch.spec.ts` (taps only on two phone profiles, no sideways scroll, 24 px targets); keyboard-only session, navigation order and skip link in Chromium and Firefox; 320 px and 200% text layout tests; 1280 px visual baselines | Pass |
| Offline, locale, seed replay, invalid import (8.7.3) | `e2e/offline.spec.ts`; `e2e/locale.spec.ts` (German locale, Auckland time zone: English copy, dollar format, identical seeded account in all three engines); `e2e/replay-golden.spec.ts` (100 pinned digests in each engine); saved-run, backup and scenario import refusals | Pass |
| Visual regressions and issue triage (8.7.4) | `e2e/visual.spec.ts` with Chromium baselines for home, lesson, desk and scenarios; triage in KNOWN_LIMITATIONS.md | Pass |
| Known limitations published (8.7.5) | [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md) with severity | Pass |
| Accessibility | axe WCAG A/AA checks on every main screen, light and dark, in all three engines | Pass |
| Security and privacy | Content security policy with no violations, no off-site request, delete-all control (SECURITY_AND_PRIVACY.md) | Pass |
| Performance | Budgets in PERFORMANCE.md | Pass |
| Stop-the-line defects | Ledger invariants, replay digests, hidden-data reveal tests, delete-all, no code from imports, no login or cloud API, honest result wording: all covered by passing tests | None found |

## Found and fixed while testing

- Checkboxes and radio buttons were 20 px on a phone; they are now at least 24 px (WCAG 2.5.8).
- Several tests relied on Chromium-only behavior (focus after a removed button, native radio wrap-around); they now check the behavior every engine shares.

Signed: execution agent, 2026-12-23. Owner sign-off belongs to the release decision in TASK-9.5.
