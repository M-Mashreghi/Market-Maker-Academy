# Release milestones and no-shortcut acceptance

| Gate | Required phase work | User-visible deliverable | Blocking proof |
|---|---|---|---|
| **M0 Engineering baseline** | Phase 0 | Buildable static app skeleton | Lint/types/tests/build, nested Vite path |
| **M1 Playable alpha** | Phases 1–2 | Guest completes a real market session | Deterministic core, FIFO, ledger, end-to-end run |
| **M2 Academy beta** | Phases 3–5 | 24 lessons, 10 scenarios, 60 reviewed questions | Content validity, scored exercises, hidden-data checks |
| **M3 Replay beta** | Phases 6–7 | Replay, comparison and local daily challenge | Digest equality, fair benchmarking disclosure |
| **M4 v1.0 release candidate** | Phase 8 and release preparation | Polished, accessible, offline-first experience | Security/performance/accessibility gates |
| **M5 Public v1.0** | Phase 9, user-authorized publishing | GitHub Pages + docs + legal/OSS files | Actual URL smoke, license, README and release evidence |
| **M6 Optional research extensions** | Phases 10–12 | Draft RFCs; implement only if separately authorized | ADR plus explicit approval and separate tests |

## Stop-the-line defects
Cannot ship if financial invariants fail, replay is inconsistent, the public view reveals hidden values, user data cannot be deleted, imported scenario executes code, the site requires login/cloud APIs, or results are advertised as genuine investment advice/verified competitions.

## Task finish criteria
A task is completed only after all its subtasks, deliverables and acceptance tests are actually met. Update the checklist/evidence in the task file, `docs/TASKS.md` and `docs/HANDOFF.md`. A phase is completed only after every required v1 task is complete AND phase gate evidence is logged.

## Publishing boundary
Local implementation and local tests may be automated. External GitHub pushes, releases, live deployment, package publishing and account changes require explicit authorization. Phase 10+ tasks are optional; do not silently expand scope.
