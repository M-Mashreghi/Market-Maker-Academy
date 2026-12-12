# Core data contracts and versioning policy

## Reference schema artifacts

- [Scenario v1](../specs/schemas/scenario-v1.schema.json)
- [Lesson v1](../specs/schemas/lesson-v1.schema.json)
- [Question v1](../specs/schemas/question-v1.schema.json)
- [Run manifest v1](../specs/schemas/run-manifest-v1.schema.json)
- [Reference examples](../examples/README.md)

The schema files are **blueprint contracts, not an implemented parser**. TypeScript runtime validation must match their requirements once developed; use a schema validator with explicit bounded data semantics. Schema major versions and engine versions must be pinned for replay compatibility.

## TypeScript domain contracts

The compile-time contracts for prices, quantities, cash, orders, fills, quotes, portfolios, scenarios, events, rejection codes and the engine API live in `src/core/types/` and are specified in [ADR-0007](./DECISIONS/ADR-0007.md). `ScenarioDefinition` mirrors the scenario JSON schema and `PlayerAction['kind']` mirrors the run-manifest action kinds; `src/core/types/contracts.test.ts` fails if they drift.

## Run manifest example

```json
{
  "schemaVersion": 1,
  "engineVersion": "0.0.0-placeholder",
  "scenarioId": "S01",
  "scenarioVersion": 1,
  "seed": "example-seed-0001",
  "initialStateDigest": "0000000000000000000000000000000000000000000000000000000000000000",
  "finalEventDigest": "0000000000000000000000000000000000000000000000000000000000000000",
  "finalResultDigest": "0000000000000000000000000000000000000000000000000000000000000000",
  "actionLog": [
    {"seq": 0, "virtualTimestamp": 0, "kind": "advance", "payload": {}}
  ]
}
```

The all-zero digests above are **placeholders, not authentic replay hashes**. A real implementation must compute them from canonicalized events and final state.

## Domain invariants

- Prices in positive integer ticks, quantities positive integer units, cash in safe integer minor currency units.
- Every fill records maker, taker, quantity, resting price and virtual timestamp; cash movement and fee entries reconcile with fill events.
- Pre-trade reservations account for outstanding bid and ask exposure. Rejected commands never mutate holdings.
- Core PRNG and event queue are deterministic under pinned version, seed and ordered action log.
- Public DTO excludes private signals and latent synthetic fair value before legitimate reveal.

## Storage and imports

Local IndexedDB holds optional completed runs, actions, preferences and mastery. All data must be exportable/deletable; handle denied quota and migrations gracefully. Imports are bounded data, not executable code. Validate schema, size and internal references, and recompute financial totals rather than trusting imported claims.

## Shareability and trust

Share codes encode scenario version, explicit seed and challenge day when applicable, not private progress or secret market tape. Browser-only personal scores are self-reported and unverifiable globally. See [REPLAY_PROTOCOL.md](./REPLAY_PROTOCOL.md).
