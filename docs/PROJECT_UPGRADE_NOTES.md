# Upgrade analysis: original blueprint -> Advanced English Edition

## Source material inspected
1. Original **MarketMakerAcademy-Claude-Blueprint** project: `CLAUDE.md`, main documentation, task catalog with 70 tasks and individual task files, task ledger, verification utility and starter guide.
2. **LibroCast-main.rar** reference: `.cursorrules`, `docs/` architecture/deployment/phases/roadmap/runbook, atomic per-task files and detailed verification logs. The LibroCast technology and Telegram/.NET policies are **not** relevant to this browser game and were not copied.

## What the original did well
Documentation-first phase breakdown; practical task checklists; dependency validation; no-server product boundary; integer accounting; seeded simulation; local-first privacy; explicit no-fake-test policy; per-session handoff.

## Gaps addressed here
- Original package contained a non-English starter guide and future additional-language work (out of scope)/RTL work despite an English-only requirement.
- Market mechanics needed a more formal contract for resting order pricing, reservation policy, cash/quantity units and replay hashes.
- Major data artifacts were narrative only; added versioned machine-readable schemas and examples.
- Content maps needed exact lesson identifiers, explicit quiz coverage and richer scenario mechanics.
- Claude Code needed scoped reusable skills, expanded task graph, conflict/stop policies, upgrade notes and isolated verification scripts.
- Product needed a stronger first-60-second flow, an honest community/GitHub strategy and measurable phase release gates.

## Preserved constraints
One free browser app, no mandatory backend or signup, optional lessons integrated with gameplay, no real-world money, no hidden telemetric tracking, authorized external publication only, transparent limitations.

## What is NOT yet implemented
Application frontend, market engine, PWA, question content, complete scenarios, replay UI, CI/deployment and live demo are **not built by this upgrade**. The package is implementation-ready specifications, samples, validation scripts and Claude Code workflow only. All task status entries remain pending.
