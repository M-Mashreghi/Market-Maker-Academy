# Information architecture and visual system

Status: specified in TASK-0.5 (2026-12-12); the navigation spine is implemented in TASK-0.6 and TASK-2.1. Every route below renders through the hash router (`src/app/router.ts`), the shared shell (`src/app/AppShell.tsx`) and its screen (`src/app/screens.tsx`). Screens whose features arrive in later tasks show the empty state from this table; none shows placeholder numbers.

Sources of truth:

| Concern | Code | Tests |
|---|---|---|
| Route catalog and screen success criteria | `src/app/routes.ts` | `src/app/routes.test.ts` |
| Design tokens (light/dark, spacing, type, color semantics) | `src/styles/tokens.css` | `src/test/tokens-contrast.test.ts`, `e2e/design-system.spec.ts` |
| Shell, navigation, focus and titles | `src/app/AppShell.tsx`, `src/app/App.tsx`, `src/app/screens.tsx` | `src/app/App.test.tsx`, `src/app/screens.test.tsx`, `e2e/navigation.spec.ts`, `e2e/no-account.spec.ts` |
| Base components | `src/shared/ui/` | `src/shared/ui/components.test.tsx`, `src/shared/ui/parseIntegerInput.test.ts` |

If this document and the code disagree, the code and its tests win; fix this document in the same change.

## 1. Routes and screen-level success criteria

All routes are hash paths (`#/...`) so the static build works from any sub-path without server rewrites. **No route requires an account**: `RouteSpec.requiresAccount` has the literal type `false`, and a test rejects any account, sign-in or log-in path. Route parameters must match `^[A-Za-z0-9_-]{1,64}$`; anything else (including `..`, encoded characters and markup) is treated as an unknown route and gets the in-app not-found state.

| Route | Area | Screen | Success criterion (user can...) | Empty / error state | Scope |
|---|---|---|---|---|---|
| `#/` | home | Home | understand the game and reach a playable mode in one activation of "Play free" | while no engine exists, say honestly that nothing is playable | v0.1 |
| `#/play` | play | Play | choose Classic, Volatility Storm or Informed Traders by keyboard or pointer and read the rules first | no mode available: explain why, link to the academy | v0.1 |
| `#/play/:runId` | play | Trading desk | quote bid/ask with size, advance the market and see every fill or explicit non-fill with cash and inventory deltas | unknown run: not-found with "Start a new run" | v0.1 |
| `#/result/:runId` | play | Debrief | read final equity, P&L, fills, drawdown and one evidence-backed mistake, then replay or retry the same seed | no fills: explain why nothing traded | v0.1 |
| `#/learn` | academy | Academy | find a lesson from levels 1-8 and see local progress | no progress: "Not started"; storage unavailable explained | v0.5 |
| `#/learn/:lessonId` | academy | Lesson | study, interact with a parameter, answer a check and record progress locally | unknown lesson: not-found with link to academy | v0.5 |
| `#/scenarios` | scenarios | Scenarios | filter S01-S10 by difficulty and duration and start one | empty filter result offers a one-click reset | v0.5 |
| `#/exams` | exam | Exams | choose a knowledge test or timed decision challenge and read its rules | no history: "No attempts yet" | v0.5 |
| `#/exams/:examId` | exam | Exam session | answer, submit and see deterministic grading with per-question review | invalid numeric answer rejected with the accepted format | v0.5 |
| `#/replay/:runId` | replay | Replay | step, pause and scrub events and inspect each fill; digest matches the original | damaged/mismatched import rejected naming the field | v0.7 |
| `#/daily` | challenge | Daily challenge | play the UTC-day seeded challenge and copy a self-reported, unverified share code | cross-midnight change labeled; no global leaderboard | v1 |
| `#/challenge/:code` | challenge | Challenge | open a shared challenge link and play the same scenario and seed; the link carries no score | mistyped, changed or unknown code refused with the reason | v1 |
| `#/stats` | stats | My progress | see local history, mastery and personal bests stored only in this browser | no history: explain how to create some, no placeholder numbers | v1 |
| `#/settings` | settings | Settings | change theme and motion preferences; export, import and delete local records | storage unavailable: explain guest-only fallback | v1 |
| anything else | - | Not found | return home or to the nearest section | always shows links to Home and Play | v0.1 |

**Run ids (TASK-2.2).** `:runId` in `#/play/:runId` is `<mode>-<seed>`: mode `classic`, `storm` or `informed`, and a seed of 8 to 32 lower-case letters or digits (Start draws 12 hex characters from `crypto.getRandomValues`). The run is rebuilt from the id, so the same link always opens the same market. The run record on the trading desk shows mode, scenario id and version, engine version and seed (`src/features/play/runSetup.ts`). A malformed id shows what a valid link looks like and a "Start a new run" link.

Primary navigation (in this order): Home, Play, Academy, Scenarios, Exams, Daily challenge, My progress, Settings. Parameterized routes are reached from their parent screens, never from the primary navigation.

## 2. Design tokens

Defined in `src/styles/tokens.css`. Components reference semantic tokens only.

- **Themes:** system preference by default; `data-theme="light"` or `data-theme="dark"` on `<html>` overrides it (the Settings control arrives with the Settings screen). Light and dark define the same set of color tokens; a test enforces this.
- **Contrast:** every text/background pair (body, muted, accent, buy/sell, gain/loss and each feedback tone) meets WCAG 2.2 AA 4.5:1 in both themes; borders and focus rings meet 3:1 against background and surface. `src/test/tokens-contrast.test.ts` computes these ratios from the CSS file.
- **Color semantics:** `--color-buy`/`--color-sell` and `--color-gain`/`--color-loss` are never used alone: buy/sell always carry the words "Buy"/"Sell", and gains/losses always carry an explicit sign (`+`/`-`).
- **Spacing:** 4px base scale `--space-1` (0.25rem) to `--space-12` (3rem).
- **Typography:** system font stack (no web-font download, no external request); monospace stack for prices and quantities so digits align; sizes `--text-xs` to `--text-2xl`.
- **Targets and focus:** `--hit-target` 44px minimum for buttons and inputs; 3px focus outline using `--color-focus`.
- **Motion:** `--duration-fast` 120ms. All animation and transitions are disabled under `prefers-reduced-motion: reduce`. Animation never affects results.

## 3. Base components (`src/shared/ui`)

| Component | Contract | States |
|---|---|---|
| `Panel` | `<section>` named by its own `h2`/`h3` (region landmark). Never renders an `h1`. | default |
| `Button` | Native `<button>`, `type="button"` by default so it never submits by accident; `primary` and `secondary` variants. | default, hover, focus-visible, disabled |
| `NumberInput` | Visible `<label>`, optional hint linked by `aria-describedby`; `type="text"` + `inputMode="numeric"` for locale-independent integers; parsing by `parseIntegerInput` (digits and optional leading minus only; no decimals, separators, exponents or unsafe integers). | pristine, valid, invalid (shown after blur or on `forceShowError`, `aria-invalid="true"`, error text linked by `aria-describedby` and starting with "Error:") |
| `Feedback` | Message with a spoken text label (Note / Done / Warning / Error), never color alone. Errors use `role="alert"`; other tones use `role="status"` so routine updates do not flood screen readers. | info, success, warning, error |

## 4. Wireframes

### Desktop (>= 64rem)

```text
+--------------------------------------------------------------------------+
| [Skip to main content]                                                   |
| Market Maker Academy   Home  Play  Academy  Scenarios  Exams  Daily  ... |
+--------------------------------------------------------------------------+
| TRADING DESK  #/play/:runId                                              |
| +---------------------------------------------+ +----------------------+ |
| | OBSERVE                                     | | QUOTE                | |
| | Price chart (+ "Show as table" toggle)      | | Bid price (ticks) [ ]| |
| |                                             | | Ask price (ticks) [ ]| |
| | Order book: Buy side | Sell side (labels)   | | Size (units)      [ ]| |
| |                                             | | Max exposure: text   | |
| | Event tape (newest first, text rows)        | | [Submit quote]       | |
| +---------------------------------------------+ | Feedback message     | |
|                                                 +----------------------+ |
|                                                 | RISK: cash, inventory| |
|                                                 | equity (signed text) | |
|                                                 | [Next event]         | |
|                                                 +----------------------+ |
+--------------------------------------------------------------------------+
| All markets are synthetic. Not investment advice.                        |
+--------------------------------------------------------------------------+
```

### Mobile (360px wide)

```text
+------------------------------+
| [Skip to main content]       |
| Market Maker Academy         |
| Home Play Academy Scenarios  |  <- navigation wraps; never hidden
| Exams Daily Progress Settings|
+------------------------------+
| RISK (sticky summary)        |
| Cash  Inventory  Equity      |
+------------------------------+
| QUOTE                        |
| Bid price (ticks)   [      ] |
| Ask price (ticks)   [      ] |
| Size (units)        [      ] |
| [Submit quote] [Next event]  |
| Feedback message             |
+------------------------------+
| OBSERVE (stacked below)      |
| Chart / table, book, tape    |
+------------------------------+
| Synthetic markets footer     |
+------------------------------+
```

### Accessibility notes

- Landmarks on every screen: skip link first in tab order, `header`, `nav` (labelled "Primary"), `main` (`id="main"`, focusable), `footer`; exactly one `h1` per screen.
- On route change (implemented in TASK-2.1): focus moves to the new `h1` (not on first load) and `document.title` becomes "<Screen> - Market Maker Academy" (Home: "Market Maker Academy"). The active primary link has `aria-current="page"`.
- Mobile order puts risk and quote controls before observation so key inputs and exposure stay visible (PLAYER_EXPERIENCE.md); no horizontal scrolling at 360px.
- Every financial input has a visible label with its unit; errors are text, linked to the input, and say what is allowed.
- The chart always has a text/table alternative; the event tape is a list of text rows. Live regions announce only fills, rejections and round end.
- Buy/sell and gain/loss always use words and signs, not color alone. Keyboard operates everything; no drag-only interaction.

## 5. Change control

Adding, renaming or removing a route changes `src/app/routes.ts`, its tests and section 1 together. Adding a color token requires light and dark values and an entry in the contrast test if it carries text.
