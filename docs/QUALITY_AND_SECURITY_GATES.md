# Quality, accessibility, reliability and security gates

This checklist is **not evidence of completed implementation**. Every gate needs a real test log and owner sign-off.

## Gate Q0: Blueprint integrity
- [ ] `python scripts/check_plan.py` passes: IDs, DAG, links, all-English content.
- [ ] `python scripts/verify_examples.py` passes.
- [ ] No manual changes to generated indices that diverge from task specifications.

## Gate Q1: First playable (Phase 2)
- [ ] Browser E2E: landing -> play -> quote -> fill -> result without backend or signup.
- [ ] All displayed cash/holdings match engine event ledger.
- [ ] Device width 360px, keyboard-only and reduced-motion user journeys smoke tested.
- [ ] CI typecheck, lint, unit tests, build all green.

## Gate Q2: Correctness (Phase 4)
- [ ] Reference golden accounting, FIFO, crossing, cancel and overflow tests.
- [ ] 1,000 seeded randomized action traces, each with invariant checks and reproducible failures (target, adjust as runtime permits).
- [ ] Replay digest equality for pinned scenario+engine version.
- [ ] No hidden-informed signals in pre-reveal player DTO.
- [ ] Agent volume bounded to prevent UI freezes.

## Gate Q3: Teaching and retention (Phase 7)
- [ ] All 24 lessons and 60+ objective questions manually content reviewed.
- [ ] Each scenario produces an event-backed debrief under baseline policy.
- [ ] UTC daily seed/day consistency test across timezones.
- [ ] Share link opens correct challenge, without suggesting trusted global results.
- [ ] All end-user content remains English.

## Gate Q4: Security and data
- [ ] No remote requests or hidden analytics in normal standalone play (unless explicitly user-initiated e.g. opening repository link).
- [ ] Imported JSON bounded, schema validated, no dynamic execution or dangerous HTML.
- [ ] Local data export/delete works even after old-schema migrations.
- [ ] Automated dependency/license check and browser CSP review.

## Gate Q5: Performance and access
- [ ] Cold load and interactive response budgets are measured on representative low-end device, not claimed from guesswork.
- [ ] No unbounded event buffers; exports capped; a long simulated run remains responsive.
- [ ] WCAG 2.2 AA-oriented review (keyboard, focus, labels, contrast, semantics); issues tracked by severity.
- [ ] GitHub Pages deployment under project subpath plus direct/reloaded deep links verified after user-approved deploy.

## Baseline test commands after app exists
`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e` if scaffolded, and `python scripts/check_plan.py`. Record exact exit code and test count per task. Do not make up a PASS for unavailable commands.
