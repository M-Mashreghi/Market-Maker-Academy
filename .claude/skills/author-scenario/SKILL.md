---
name: author-scenario
description: Author a reviewed, deterministic, safe learning scenario.
---

# Author Scenario

1. Start with docs/SCENARIO_BIBLE.md, specs/schemas/scenario-v1.schema.json and example scenario-S01.json.
2. Pick one learning objective, bounded event model, sufficient initial portfolio and scoped hidden data.
3. Validate schema, build a no-action run and two baseline agent runs with fixed seed.
4. Add event-backed feedback and tests for no-fill, reject and hidden-data reveal.
5. Add content review and links from lesson/question; do not fabricate trade logs.
