# English copy reference

The one place for player-facing wording (TASK-8.1.1). The policy lives in [ENGLISH_STYLE_GUIDE.md](./ENGLISH_STYLE_GUIDE.md); finance terms and their definitions are in `content/glossary-terms.json`, shown in the Glossary section of the Academy page (`#/learn`). The machine-checked part of this page is `src/shared/terminology.ts`, enforced by `src/test/english-copy.test.tsx` on every `npm run test`.

## Spelling and terms

US English throughout. One spelling per concept:

| Use | Never | Notes |
|---|---|---|
| profit or loss | P&L, PnL, profit and loss | "P&L" is fine in code comments only. |
| midprice | mid-price, mid price | The average of best bid and best ask. |
| canceled, canceling | cancelled, cancelling | Also "Canceled" in table headings. |
| market maker | marketmaker | "market-maker" only as a modifier ("market-maker risk"). |
| order book | orderbook | Ids such as `order-book` are not copy. |
| behavior, color | behaviour, colour | |
| bid, ask, spread, inventory, markout, fill | | Defined on first use; see the glossary. |
| tick, units | | Prices are whole ticks; quantities are whole units. |

## Money and prices

- The engine keeps exact integers: prices in ticks, cash in minor units (cents). Text is made only at the display boundary by `src/shared/format.ts`.
- Cash, fees and profit or loss: `usd` gives `$1,234.56`; losses are `-$3.50`; gains on signed figures are `+$12.00` (`signedUsd`), so sign never depends on color.
- Prices: ticks first, dollars beside them where there is room (`9998 ticks ($99.98 each)`, an "In dollars" column in Market depth). Inputs stay in ticks.
- Display formatting never feeds back into the engine; a test checks the digits equal the engine's exact `formatMinor` up to `Number.MAX_SAFE_INTEGER`.

## Controls and messages

- Buttons are short verbs: "Place quote", "Cancel", "End session", "Replay", "Play again", "Download a backup".
- Confirmations repeat what will happen: "Yes, end it now", "Yes, restore this backup".
- Errors say what was refused, the value, and what to do: "Not enough free cash for the bid: it reserves $200.00, you have $199.99 free."
- Statuses are complete sentences in a live region ("Copied.", "Shared.").
- Empty states say why there is nothing and what to do next; never show 0 where a value is missing ("Not available: ...").

## Claims

Never claim guaranteed or risk-free profit, verified scores or ranks, or a global leaderboard. Sentences that deny these ("there is no global ranking") are allowed. Results are always "local" and "self-reported" or "unverified".

## Checks

- `src/test/english-copy.test.tsx`: no letters from non-Latin scripts (Greek allowed for math symbols) in shipped code, content and docs; one spelling per term; no forbidden claims or placeholder text (TODO, TBD, lorem ipsum, undefined, NaN); every route renders a heading, real copy and a name on every control.
- `e2e/english-layout.spec.ts`: at 320 px, the desk, debrief, daily page, My progress and a lesson have no horizontal page scroll and no element that clips its text.
- `python scripts/check_plan.py`: English-only file names and no Arabic or Persian script in any text file.
