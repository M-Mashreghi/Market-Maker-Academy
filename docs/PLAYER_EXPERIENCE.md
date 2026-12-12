# Player experience and interaction design

## First 60 seconds
1. Landing: one bold call-to-action, **Play Free**; show a short real in-app animation, not a fabricated trade feed.
2. One screen states objective: “You quote a buy price and a sell price. Customers may trade with you. Keep your inventory under control.”
3. A starter scenario grants cash and initial inventory; a small quote composer shows Bid, Ask, size, expected maximum exposure.
4. User submits a quote, presses **Next Event**, sees a customer order and the resulting fill or explicit non-fill.
5. A feedback chip names what happened and why; first game can finish in 2–4 minutes (target, not claim).
6. Result includes P&L, inventory path, risk, evidence, **Retry same seed** and **Try different quote**.

## Screen specifications
| Screen | Essential affordances | Empty/error state | Acceptance proof |
|---|---|---|---|
| Landing | Play, Learn, About, GitHub | No required account | E2E 1 click to mode |
| Mode selection | Classic, Volatility Storm, Informed Traders | Selected mode explains rules | Keyboard selectable |
| Trading desk | Price chart, visible depth, bid/ask editor, cash, inventory, event tape | Quote rejection specific; chart fallback table | Quote affects core and result |
| Result | Equity/P&L, fills, drawdown, likely reasons, replay action | No trades shows useful explanation | Linked to exact run |
| Lessons | Progress map, glossary, interactive step | Missing lesson yields 404 in-app | Math tested |
| Scenarios | Filter category, difficulty, duration | Empty filter reset | All packs load |
| Quiz | Answers, time and per-question feedback | Invalid numeric input shown | Deterministic grading |
| Replay | Timeline, pause, step, event details | Damaged import rejected | Hash equality |
| Daily | UTC day and challenge code | Cross-midnight reset clearly labeled | Same day produces same challenge |
| Settings | Export, import, clear local data, accessible preferences | Storage unavailable -> guest-only fallback | Deletion verified |

## UX design rules
- Distinguish public midprice from hidden fair value. Never display “execution probability” as a fact when the model is only a projection.
- In beginner mode, allow width/center/size controls with live **derived** bid/ask, plus a one-line explanation. Advanced mode exposes explicit limit prices and order IDs.
- Display fill event, party type if visible, quantity, price, fees, inventory delta and cash delta in accessible text.
- Avoid red/green-only encoding: use Buy/Sell labels, shapes and plain language.
- Show empty orders without fabricated transactions; no fake live trades or dashboards masquerading as implemented simulation.
- Responsive designs must preserve decision workflow at narrow widths. Key inputs remain visible while reading simplified depth.
- Accessible reduced-motion and screen-reader live regions must announce only meaningful events, not flood output.

## Delight without addiction
Replay and thoughtful improvement replace streak pressure and exploitative engagement. Optional daily challenges are date-seeded, no penalties for missing a day. Share results as a self-reported snapshot; never shame users for losses.
