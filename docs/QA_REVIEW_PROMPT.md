# Claude Code independent review prompt

Review the current Market Maker Academy implementation with an adversarial engineering mindset. Use `CLAUDE.md`, `docs/ENGINE_FORMAL_SPEC.md`, `docs/QUALITY_AND_SECURITY_GATES.md` and `docs/TASKS.md` as acceptance contracts.

Prioritize money arithmetic and order reservations, price-time FIFO, event tie-breaking, replay digests, hidden-information leakage, misleading score claims, unsafe import JSON, offline/version migrations, accessibility and test omissions. Inspect real code; run checks where supported.

Produce findings ordered by severity with file path/line, reproduction steps, risk, affected task IDs and proposed fix. Do not rewrite unrelated code. Do not claim unrun tests passed, and never update a task to `[x]` without direct validation. All review output in English.
