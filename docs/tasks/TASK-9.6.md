# TASK-9.6 — Contributor onboarding and playable open-source launch

| Field | Value |
|---|---|
| **ID** | `TASK-9.6` |
| **Phase** | 9 — Open-source release and deployment |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-9.5](./TASK-9.5.md), [TASK-8.8](./TASK-8.8.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Turn the release into an approachable GitHub project.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **9.6.1** — Document one-click browser demo and real setup commands.
- [x] **9.6.2** — Capture an honest GIF from the actual implemented game.
- [x] **9.6.3** — Add good-first-issues from safe scoped tasks.
- [x] **9.6.4** — Publish scenario authoring examples and support policy.
- [x] **9.6.5** — Verify project subpath and deep link behavior in deployed demo.
- [x] **9.6.6** — Add a maintainer release and upgrade checklist.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] README promises match running features.
- [x] Publishing remains user-authorized.
- [x] All listed subtasks verified; no design or test shortcuts.

## 6. Test strategy
- Relevant unit / integration / Playwright test commands and exact observed exit codes.
- `python scripts/check_plan.py` and `python scripts/verify_examples.py`.
- Add at least one negative/edge test; no fabricated evidence.

## 7. Anti-goals and risks
- No arbitrary code execution, unverified global ranking, real-money routing or mandatory remote service.
- Do not treat a document or mockup as a working product.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | docs/media/demo.gif and e2e/demo-video.spec.ts (new), examples/community/scenario-S90-quiet-open.json and src/test/community-example.test.ts (new), docs/SUPPORT.md, docs/GOOD_FIRST_ISSUES.md, docs/MAINTAINER_RELEASE_CHECKLIST.md (new), README.md, CONTRIBUTING.md, docs/DEMO_CAPTURE.md, docs/FILE_MAP.md, src/test/open-source.test.ts, e2e/capture.spec.ts, e2e/deployed.spec.ts. Commit 7286889 and the follow-up, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1440 tests), `npm run build`, `npm run test:e2e` (107 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. Firefox live checks run in parallel with other browsers timed out in the test driver on this loaded machine (new page, reload); alone they pass, so the documented command uses one worker. Firefox reported the favicon as a failed request when the next navigation cancelled it; the smoke test now ignores aborted requests only, and a missing file still fails on its status code. |
| Scenario/fixture or E2E evidence | 9.6.1: README has the live demo link, example challenge links and the exact setup commands, all checked by `src/test/open-source.test.ts` (links resolve). 9.6.2: `MMA_CAPTURE=1 npx playwright test e2e/demo-video.spec.ts --project=chromium` (1 passed) recorded the real build on Classic seed 00010f10ffab; ffmpeg made docs/media/demo.gif (13 s, 1.1 MB) showing quote, fill and a debrief with a $0.53 loss; the README caption names the seed. 9.6.3: five scoped good-first-issue drafts with files and tests in docs/GOOD_FIRST_ISSUES.md (opening them on GitHub is the owner's step; no GitHub CLI or token here). 9.6.4: worked community scenario S90 Quiet Open imports through the app's checks, plays to the end within limits for three seeds and two policies deterministically, and is refused when edited to hold a link or exceed limits (`src/test/community-example.test.ts`); support policy in docs/SUPPORT.md. 9.6.5: Pages run 51970376307 green (build, deploy, live smoke test); from this machine `MMA_SITE_URL=https://m-mashreghi.github.io/Market-Maker-Academy/ npx playwright test e2e/deployed.spec.ts`: Firefox alone 5 passed twice, Chromium and WebKit 8 passed and 2 skipped (WebKit keyboard and offline): every route by deep link and reload under the subpath, English only, keyboard path, offline re-entry. 9.6.6: docs/MAINTAINER_RELEASE_CHECKLIST.md. |
| Security/accessibility notes | The GIF and every README image have descriptive alt text (tested). |
| Changes to contracts or ADRs | docs/SUPPORT.md, docs/MAINTAINER_RELEASE_CHECKLIST.md. |
| Remaining blockers | None for v1. Owner steps on GitHub: open the drafted good first issues, create the labels in docs/LABELS.md, enable private vulnerability reporting. |
| Review / completion date | 2026-12-26 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
