---
name: release-gate
description: Independently review the release gates and produce an evidence-based release decision.
---

# Release Gate

1. Read docs/RELEASE_GATES.md, docs/QUALITY_AND_SECURITY_GATES.md and docs/TASKS.md.
2. Verify hard gates, financial correctness, replay integrity, content review, accessibility, privacy and static build.
3. Run documented test suite and examine actual artifacts and deploy link if authorized.
4. Output go/no-go with blocking findings and exact evidence. No external deploy/push without approval.
