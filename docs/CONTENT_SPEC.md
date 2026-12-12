# Content specification: 24 lessons / 8 levels

Every lesson must contain: `id`, `version`, `title`, `level`, `prerequisites`, `learningObjectives`, `conceptText`, `examples`, `interactiveExercise`, `checkQuestions`, `skillTags`, `scenarioLinks`, `reviewedBy` (or review status). The content renderer must validate before displaying.

| Level | Lesson IDs | Topics | Capstone |
|---|---|---|---|
| 1 Market Basics | L01–L03 | Mid-price & bid/ask; spread; liquidity | Quote an introductory market |
| 2 Fair Value | L04–L06 | Expected value; discrete probability; private info | Price a dice/card claim |
| 3 Quoting | L07–L09 | Quote size; spread capture; inventory skew intro | Tune quote width in calm market |
| 4 Execution | L10–L12 | Limit vs market; order book; price-time FIFO | Observe partial fills |
| 5 Risk | L13–L15 | Inventory; equity/P&L; adverse selection | Inventory Trap |
| 6 Dynamic Markets | L16–L18 | News; volatility; order flow competition | Breaking News |
| 7 Quant Models | L19–L21 | Inventory-aware bots; reference bots; stylized stochastic models | Compare baseline bots |
| 8 Research | L22–L24 | Reproducibility; backtest pitfalls; robust evaluation | Tournament review |

## Editorial requirements
- Accessible English primary copy; an English-only editorial style guide in Phase 8. Use a term glossary (mid-price, spread, liquidity, marketable, adverse selection, inventory).
- Every formula includes variable definitions, units and a worked example. Test expected-value numeric outputs using deterministic fixtures.
- Every level needs both a conceptual and an applied exercise; advanced sections may be skipped without blocking game mode.
- Separate *illustrative assumed behavior* from general market facts. No claims of real-profitability or strategy efficacy.
- An exercise involving fills must call the same simulation core as free play, not maintain its own fabricated fills.
- Teachers/contributors can add content via versioned files, not code changes to the renderer.

## Content acceptance
A lesson is complete only when its schema validates, interaction works, explanations are proofread, calculations have tests, a novice can understand the primary outcome, and the lesson has one practice link.

## Detailed authoring map

The exact L01–L24 lesson titles and interactive labs are cataloged in [CURRICULUM_BLUEPRINT.md](./CURRICULUM_BLUEPRINT.md). Do not declare an entire level complete until every required lesson exists, passes schema validation and has mathematical-review evidence.
