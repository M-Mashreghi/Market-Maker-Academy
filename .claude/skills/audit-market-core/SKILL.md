---
name: audit-market-core
description: Review simulation correctness, money accounting, FIFO, privacy and replay.
---

# Audit Market Core

1. Review docs/ENGINE_FORMAL_SPEC.md, docs/AGENT_AND_MARKET_MODELS.md and docs/REPLAY_PROTOCOL.md.
2. Verify exact tick units, resting-order price, partial fills, cancel, reservation release and fee ledger.
3. Execute golden fixtures and seeded invariants; inspect rejection atomicity and event ordering.
4. Look for player public view leakage of private fair value and informed signals.
5. Record defects with reproduction seed and tests; do not declare issues fixed without rerunning.
