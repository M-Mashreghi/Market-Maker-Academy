# Roadmap — browser game first, community value second

The project exists to create a useful, beautiful, free open-source game that users can play, replay and contribute to. GitHub stars are a possible outcome, **not a product requirement or a promise**. Monetization, paid APIs and a server are out of scope for v1.

## Release milestones

| Milestone | Phases | Outcome | Blocking conditions |
|---|---|---|---|
| M0 — Engineering baseline | 0 | Build/test skeleton, contract definitions, plan validation | Clean blueprint checks and static build when scaffolded |
| M1 — Playable alpha | 1–2 | Free guest can quote, see actual fills, manage inventory and debrief | FIFO, cash ledger, hidden-info boundary and E2E |
| M2 — Academy beta | 3–5 | 24 lessons, 10 scenarios, 60+ questions | Independent content/math verification |
| M3 — Replay beta | 6–7 | Replay, diagnostics, benchmark and offline date-seeded challenge | Replay digest, fair comparison and no fake rank |
| M4 — v1 release candidate | 8 | English-only, accessible, privacy-preserving, offline-first browser UI | Device/accessibility/security checks |
| M5 — Public v1 | 9 | Real GitHub repository, screenshots and static demo after approval | Release checklist and verified live smoke |
| M6 — Optional expansion | 10–12 | Advanced synthetic research and community authoring | Separate approval, RFC/ADR, specialized QA |

## Scope controls
- First useful action should be a playable quote, not a forced tutorial or account screen.
- Free play continues when local storage is unavailable; anonymous progress is optional.
- A game cannot fill an order without a real simulated counterpart crossing the modeled book.
- Local device scores and shared screenshots are **not cheat-proof global results**.
- Every player-visible English explanation must be grounded in an engine event or explicit scenario assumption.
- Avoid adding speculative multiplayer and arbitrary strategy code until the initial game is stable and genuinely enjoyed.

See [RELEASE_GATES.md](./RELEASE_GATES.md) for formal criteria and [PROJECT_PHASES_AND_TASKS.md](./PROJECT_PHASES_AND_TASKS.md) for all tasks.
