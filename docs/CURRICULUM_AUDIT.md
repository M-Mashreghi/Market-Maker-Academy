# Curriculum audit: lessons L01 to L24

This audit (TASK-3.7) records what each shipped lesson covers, how its numbers are checked, which game it links to and its editorial review status. The matrix below is generated from `content/` by `python scripts/curriculum_matrix.py`; `python -m unittest discover -s scripts/tests` fails if this copy differs from the content.

## Coverage matrix

<!-- matrix:begin -->
| Lesson | Level | Title | Objectives | Skills | Labs | Check questions | Prerequisites | Practice scenario | Intended scenario | Review status |
|---|---|---|---|---|---|---|---|---|---|---|
| L01 | 1 | Bid, Ask and Midprice | 3 | quotes, spread | quote_spread | Q001, Q030 | none | S01 | S01 | `technical_review` |
| L02 | 1 | Spread and Trade Direction | 3 | spread, order-types | order_trace | Q002, Q031, Q060 | L01 | S01 | S01 | `technical_review` |
| L03 | 1 | Liquidity and Depth | 3 | liquidity, order-book | order_trace | Q003, Q007, Q032 | L02 | S06 | S06 | `technical_review` |
| L04 | 2 | Expected Value | 3 | probability, fair-value | expected_value | Q004, Q026 | L01 | S02 | S02 | `technical_review` |
| L05 | 2 | Conditional Probability | 3 | probability, information | expected_value | Q005, Q033 | L04 | S04 | S04 | `technical_review` |
| L06 | 2 | Uncertainty and Quote Width | 3 | quotes, information | market_sandbox | Q006, Q034, Q059 | L05 | S04 | S04 | `technical_review` |
| L07 | 3 | Spread Versus Fill Rate | 3 | quotes, spread | market_sandbox | Q008, Q035 | L06 | S02 | S02 | `technical_review` |
| L08 | 3 | Quote Size | 3 | quotes, risk | market_sandbox | Q009, Q036 | L07 | S03 | S03 | `technical_review` |
| L09 | 3 | Quote Skew | 3 | quotes, inventory | quote_spread | Q010, Q037 | L08 | S03 | S03 | `technical_review` |
| L10 | 4 | Limit and Market Orders | 3 | order-types, order-book | order_trace | Q011, Q028, Q038 | L03 | S01 | S01 | `technical_review` |
| L11 | 4 | Price-Time Priority | 3 | order-book | order_trace | Q012, Q029 | L10 | S07 | S07 | `technical_review` |
| L12 | 4 | Partial Fills and Cancels | 3 | order-book, order-types | order_trace | Q013, Q039 | L10 | S01 | S01 | `technical_review` |
| L13 | 5 | Cash, Inventory and Equity | 3 | risk, accounting | market_sandbox | Q014, Q040, Q058 | L08 | S03 | S03 | `technical_review` |
| L14 | 5 | Drawdown and Position Limits | 3 | risk | market_sandbox | Q015, Q042, Q041 | L13 | S09 | S09 | `technical_review` |
| L15 | 5 | Adverse Selection | 3 | risk, information | market_sandbox | Q016, Q027, Q043 | L13, L05 | S04 | S04 | `technical_review` |
| L16 | 6 | Public News | 3 | news, risk | market_sandbox, market_sandbox | Q017, Q044, Q045 | L14 | S05 | S05 | `technical_review` |
| L17 | 6 | Volatility Regimes | 3 | volatility, quotes | market_sandbox, market_sandbox | Q018, Q046, Q047 | L16, L06 | S09 | S09 | `technical_review` |
| L18 | 6 | Competition and Order Flow | 3 | order-book, competition | order_trace | Q019, Q048 | L11 | S07 | S07 | `technical_review` |
| L19 | 7 | The Reference Market Maker | 3 | models, inventory | market_sandbox | Q020, Q049 | L09, L13 | S03 | S03 | `technical_review` |
| L20 | 7 | Risk Aversion and the Reservation Price | 3 | models, risk | quote_spread | Q021, Q050, Q051 | L19 | S09 | S09 | `technical_review` |
| L21 | 7 | Stylized Stochastic Quotes: What the Model Assumes | 3 | models | market_sandbox | Q022, Q052, Q053 | L20 | S04 | S04 | `technical_review` |
| L22 | 8 | Reproducible Experiments | 3 | research | market_sandbox | Q023, Q054, Q061 | L19 | S10 | S10 | `technical_review` |
| L23 | 8 | Common Backtest Pitfalls | 3 | research | market_sandbox | Q024, Q055 | L22 | S10 | S10 | `technical_review` |
| L24 | 8 | Robustness Across Seeds | 3 | research | market_sandbox | Q025, Q056, Q057 | L23 | S10 | S10 | `technical_review` |
<!-- matrix:end -->

Every level has a conceptual block (introduction or explanation) and an applied block (a lab). All 24 lessons have at least one lab, one check question and one practice game.

## How worked examples are checked

Each number in a worked example or answer key is checked twice, by independent code:

- `scripts/tests/test_curriculum_math.py` recomputes the examples in Python with its own price-time FIFO book, exact fractions and the model formulas. It does not use the app's code.
- `src/content/curriculum.test.ts` recomputes them with the code the labs use. Order examples go through the engine's `submitOrder` and `cancelOrder`. Examples quoted from game runs (L13 to L19, L21 to L24) are re-run on the real engine with their fixed seeds, so an engine change that alters them fails the test instead of leaving stale numbers in a lesson.

Two errors were caught this way while writing the lessons and fixed before release: a queue example that claimed a buy of 5 reaches the second price level (L18), and an expected value in a boundary test of my own.

## Prerequisites and scenario links

- Prerequisites always point to earlier lessons in course order, and lessons in levels 1 to 4 need nothing from levels 5 to 8. Prerequisites are advice, never a lock; a test checks both rules.
- Every practice game and every lab scenario must be playable; the content loader refuses a lesson that links to a scenario that is not.
- The "Intended scenario" column follows `docs/SCENARIO_BIBLE.md`. Since TASK-4.6 all ten scenarios are playable, so every lesson practises in a real scenario; no stand-ins remain. A lesson may practise in a scenario other than the one first intended when that scenario teaches the concept better; the matrix shows both.

## Glossary

The glossary (`content/glossary-terms.json`) has one entry per concept and one spelling per term: *midprice*, *market maker*, *order book*, *profit or loss*. A test checks that every term a lesson lists is linked or named in that lesson, that every glossary term is used by some lesson, and that variant spellings such as *mid-price* or *P&L* do not appear.

## Editorial review status

Every lesson and question is at `technical_review`: its mathematics is verified by the two test suites above and its text was read by its author against `docs/ENGLISH_STYLE_GUIDE.md` and the honest-claims rules (a test also rejects promises of profit or real-world prediction). **No independent human expert or editor has reviewed the content yet.** A lesson moves to `approved` only after such a review, recorded with the reviewer and date in its file history.
