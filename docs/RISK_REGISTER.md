# Engineering and product risk register

| Risk | Severity | Trigger | Prevention / mitigation | Verification owner |
|---|---|---|---|---|
| Money arithmetic drift | Critical | P&L mismatch | Integer units, test fixtures, overflow guards | Engine |
| Replay nondeterminism | Critical | Same inputs produce different events | Seeded PRNG, stable queue, digests | Engine |
| Hidden information leakage | High | Informed trader state exposed | Actor-scoped public DTO, tests | Engine/UI |
| Fake fill mechanics | High | UI invents trades without matching | Core-only fills, integration E2E | Product/Engine |
| Scope explosion | High | Backend/AI/multiplayer added before v1 | Milestone gates and ADR approval | Maintainer |
| Untrusted replay imports | High | Malformed huge/untrusted JSON | Bounds/schema/no execution | Security |
| Inaccessible game controls | High | Keyboard/screen-reader flow blocked | Early automated + manual checks | UX |
| Not useful after tutorial | Medium | No one replays or contributes | Replay and seed comparison; user interviews | Product |
| Misleading rankings | Medium | Client-generated results treated as verified | Clear “unverified” labels | Product |
| Content/math errors | High | Wrong quiz answer | Independent numeric verification and review | Education |
| Static deploy failure | Medium | Deep links reload as 404 | Hash router, base path test | Release |
| PWA stale assets | Medium | App version mismatch after deploy | Versioned caches, safe upgrade path | Release |

## Escalation
Stop the current task if a critical issue is discovered. Record exact reproduction, violated invariant, affected tasks, test evidence and remediation owner in `docs/HANDOFF.md`. Do not mark later dependent tasks completed.
