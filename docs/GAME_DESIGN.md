# Game Design and Market Mechanics

## Three entry modes
- **Classic Market:** steady exogenous synthetic tape, simple explanation of spread vs fills.
- **Volatility Storm:** regime switch plus price shock; asks the player to manage spread and exposure.
- **Informed Traders:** some customer agents see private fair-value hints; post-game explains adverse selection.

## Game loop specification
1. Choose mode and seed; initialize session and player portfolio.
2. Show mid/indicative price, visible market depth and current inventory (not latent fair value unless scenario says visible).
3. Player places two-sided quote with separate bid/ask price and quantities, or cancels/updates orders. Validate constraints before entering engine.
4. Agents create marketable or limit orders on an exogenous virtual-time tape. Match with price-time priority. Record Fill/Cancel/Reject and portfolio change.
5. Player observes and responds. The score is not final until the run ends.
6. Debrief includes final equity/P&L, exposure, fill ratio, benchmark, time-series and explanation anchored to actual events.

## Quote editor design
- Beginner mode: a **spread** slider, **center skew** slider, **size** slider plus explicit Buy / Sell quotes (two price values).
- Advanced mode: direct integer tick quote price and size; cancellation toggles and risk constraints.
- Do not infer fill simply from proximity to the mid-price; actual executions require a modeled marketable opposite order and matching rules.

## Synthetic model defaults (illustrative, calibrate per scenario)
- One asset `SYNTH-USD`, nominal around 100.00, tick 0.01, quantity whole units, initial cash 10,000.00. Use integers internally (`10000` ticks if 0.01 tick, `1000000` cash minor units).
- Simulation duration: e.g. 60 to 300 virtual seconds, deterministic rounds/events, no real-time wall-clock dependence.
- Agents: noise traders, liquidity takers, competitor market maker, informed trader only in designated scenarios.
- Price/value model: seeded drift/noise/shock; never pretend these reflect real exchange calibration.
- Fees: use explicit per-trade maker/taker schedule and cash ledger entry; configured zero for intro if preferable.

## State machine
`created → ready → running ↔ paused → finished` with `invalid` as a safe terminal error for corrupt imports. In exam mode, pausing may be disabled, and action budget measured in virtual time (clear user disclosure).

## Levels (see CONTENT_SPEC)
8 × 3 lessons → 24 lessons; each has explanation, parameter-driven example, one practice interaction, short concept check, debrief and link to relevant scenario.

## Scenario matrix
| Code | Name | Core learning target | Unlock |
|---|---|---|---|
| S01 | First Quote | Bid/Ask, two-sided markets | Beginner |
| S02 | Tight vs Wide | Fill likelihood vs spread | Beginner |
| S03 | Inventory Trap | Position/risk constraint | Intermediate |
| S04 | Informed Trader | Adverse selection | Intermediate |
| S05 | Breaking News | Information shock | Intermediate |
| S06 | Liquidity Drought | Depth/spread | Intermediate |
| S07 | Maker Competition | Queue/quote improvement | Advanced |
| S08 | Latency Challenge | Action delay | Advanced |
| S09 | Volatility Shock | Regime-dependent quoting | Advanced |
| S10 | Multi-Regime Tournament | Robust performance across chapters | Advanced |

## Explainability feedback
A debrief may say "Your inventory increased to 40; the mid-price then fell by 1.20" if data proves it. It must **not** claim "an informed trader definitely caused your loss" without the modeled evidence. Include event IDs/timestamps alongside all major diagnostics.

## Accessibility
Never encode bid/ask or profit/loss solely by color; use labels and signs. Allow keyboard input of exact prices; support pause animation, reduced motion and short textual book summary.
