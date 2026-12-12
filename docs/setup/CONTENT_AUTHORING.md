# Adding lessons, questions and scenario packs (future contributor instructions)

All content must have stable ID/version, be schema validated and include a reproducible fixture. New files should not require changing simulation algorithms or grading logic. Author only synthetic market data or appropriately licensed assets.

### Scenario author checklist
- Distinguish public price, fair value and hidden private signals.
- Bound all quantities/events/durations, set tick size and risk limits.
- Include goal, expected educational outcome, seed fixture and debrief explanation.
- Run validation and one scripted baseline playthrough.

### Question author checklist
- One objectively verifiable keyed answer (or complete correct set), all necessary assumptions, nonleaky hint and individual option feedback.
- Validate math with independent calculation and boundary tolerances.

### Lesson author checklist
- Three lesson steps: conceptual explanation, manipulable example, game/application; glossary and linked scenario.
- Keep teaching and market model grounded; no guaranteed trading outcome claims.
