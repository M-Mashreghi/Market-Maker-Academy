# Market Maker Academy

**A free, open-source browser game that teaches market making by letting you do it.** Quote a buy price and a sell price, watch simulated traders fill your orders in a real order book, manage the inventory you pile up, then read a debrief that explains what happened and why.

No account, no download, no tracking and no real money. Everything runs in your browser.

**[Play it now](https://m-mashreghi.github.io/Market-Maker-Academy/)** · [Today's challenge](https://m-mashreghi.github.io/Market-Maker-Academy/#/daily) · [Academy](https://m-mashreghi.github.io/Market-Maker-Academy/#/learn) · [Version 1.0.0 release notes](./docs/RELEASE_NOTES_v1.0.0.md)

![A 13-second loop recorded from the real game: a quote of 9998 / 10002 is placed, a buy fills, the rounds play, and the debrief shows a $0.53 loss with one thing to work on](./docs/media/demo.gif)

The loop above is Classic with seed `00010f10ffab` ([play the same market](https://m-mashreghi.github.io/Market-Maker-Academy/#/play/classic-00010f10ffab)). It is recorded from the real build by `e2e/demo-video.spec.ts`, and it shows a loss because that is what this quote earned.

![The trading desk during a Classic session: session clock, account, market depth, quote editor and price history](./docs/media/desk.png)

## What you can do

- **Play [10 scenarios](#scenarios)**, from a calm first market to a three-chapter tournament. A session is 90 seconds to 3 minutes of market time in 10-second rounds; pause, step one round or let the clock run.
- **Learn from every fill.** Your orders sit in a price-time priority book with partial fills, cancels, cash and inventory reservations and fees. Nothing is faked: the debrief, measures and charts come from the same events.
- **Study 24 lessons** in an 8-level academy, with interactive labs that run the real engine and check questions. Progress is saved in your browser.
- **Take quizzes and exams**: 61 questions, eight level quizzes, two timed decision exams scored by replay, and per-skill mastery.
- **Replay any run** with scrub, speed and jump-to-fill, compare it against reference bots, and see patterns in your trading with links to the lessons that explain them.
- **Daily challenge and challenge links**: everyone gets the same market each UTC day, and any seed can be shared as a link. Scores are your own, not a verified global ranking.
- **Play offline** after the first visit, on a phone or a desktop, with a keyboard or a screen reader.

| Home | Debrief | Lesson |
|---|---|---|
| ![Home page](./docs/media/home.png) | ![Debrief after a Classic session, showing a small loss and one thing to work on](./docs/media/debrief.png) | ![Lesson 1 in the academy](./docs/media/lesson.png) |

Screenshots are captured from the real build by `e2e/capture.spec.ts` (see [Screenshots and demo capture](./docs/DEMO_CAPTURE.md)).

## Scenarios

| Scenario | Difficulty | Market time | What you practice |
|---|---|---|---|
| Classic | Beginner | 120 s | Quote both sides of a calm market and earn the spread |
| Tight or Wide? | Beginner | 90 s | Compare a tight quote with a wide one |
| Inventory Trap | Intermediate | 120 s | Handle inventory that loses value while sellers push the price down |
| Informed Traders | Intermediate | 120 s | Trade against people who know something you do not |
| Breaking News | Intermediate | 120 s | Update quotes when public headlines move the price |
| Liquidity Drought | Intermediate | 120 s | Quote when customers are few and the book is thin |
| Rival Market Maker | Advanced | 120 s | Compete with another market maker on price and queue position |
| Latency Challenge | Advanced | 120 s | Manage risk when your orders and cancels arrive 2 seconds late |
| Volatility Storm | Advanced | 90 s | Decide when to widen, cancel or cut exposure as volatility jumps |
| Multi-Regime Tournament | Advanced | 180 s | Adapt across a quiet market, a headline and a storm |

You can also import a scenario written by someone else, as a checked JSON file, from the [Scenarios screen](https://m-mashreghi.github.io/Market-Maker-Academy/#/scenarios).

## Example challenges

Every run is a mode plus a seed. Open one of these, play it, and send the link to a friend: they get the identical market.

- [Classic](https://m-mashreghi.github.io/Market-Maker-Academy/#/play/classic-00010f10ffab): a calm first game
- [Breaking News](https://m-mashreghi.github.io/Market-Maker-Academy/#/play/news-00010f10ffab): headlines move the price mid-session
- [Today's shared market](https://m-mashreghi.github.io/Market-Maker-Academy/#/daily): the same for everyone until 00:00 UTC

When running locally, add the part from `#` onward to `http://localhost:5173/`.

## Run it locally

You need Node 22 (Node 20 or newer works) and npm. Python 3 is only for the plan and content checks.

```sh
git clone https://github.com/M-Mashreghi/Market-Maker-Academy.git
cd Market-Maker-Academy
npm ci
npm run dev
```

Open the address it prints (usually <http://localhost:5173/>). To build the static site: `npm run build`, then `npm run preview`.

`npm run verify` runs the type check, lint, unit tests and build. For the browser tests, run `npx playwright install chromium firefox webkit` once, then `npm run test:e2e` and `npm run test:e2e:browsers`. [docs/CI.md](./docs/CI.md) lists every command CI runs.

## Controls

Type a bid and an ask in ticks (100 ticks = $1.00) and a size, then **Submit quote**. **Play one round** advances 10 seconds of market time; **Run the clock** plays on its own. Buttons widen, narrow and shift your quote. With a keyboard: Alt+Shift+Q (bid field), Alt+Shift+S (submit), Alt+Shift+R (one round), Alt+Shift+P (start or pause); turn them off in Settings.

Tested in Chromium, Firefox and WebKit (Safari's engine), on desktop and phone sizes. Known gaps are in [docs/KNOWN_LIMITATIONS.md](./docs/KNOWN_LIMITATIONS.md).

## How it works

- **Engine** (`src/core`): pure, deterministic TypeScript. Integer price ticks, integer quantities and cash in cents; a price-time FIFO order book; seeded market agents (noise traders, informed traders and other market makers); virtual time. No clock, randomness or browser APIs inside it.
- **Replays**: scenario version, engine version, seed and your actions always produce the same events, checked by a digest. That is how replays, exams and challenge links work without a server.
- **App** (`src/app`, `src/features`): Vite, React 19 and strict TypeScript, hash routes for static hosting.
- **Content** (`content/`): lessons, scenarios and questions as validated JSON.
- **Storage**: IndexedDB in your browser only, with export, import and delete-all in Settings.

More: [architecture](./docs/ARCHITECTURE.md), [engine specification](./docs/ENGINE_FORMAL_SPEC.md), [scenario bible](./docs/SCENARIO_BIBLE.md), [replay protocol](./docs/REPLAY_PROTOCOL.md), [security and privacy](./docs/SECURITY_AND_PRIVACY.md).

## FAQ

**Is this investment advice, or can I trade real money with it?**
No. Every market is synthetic, there is no broker connection, and nothing here is investment advice. Doing well in the game says nothing about real markets, which have costs, rules and competitors the game leaves out ([engine assumptions](./docs/ENGINE_ASSUMPTIONS.md)).

**Is it fair? Can the game cheat me?**
Your orders only fill when a simulated trader's order meets your price in the book, in time order, at the resting order's price. Hidden information (such as what informed traders know) stays hidden until the debrief, and the debrief shows it. There is no rubber-banding and no guaranteed profit or loss: the scenario acceptance tests show both outcomes happen.

**Are scores comparable?**
For the same seed, yes: the same actions give the same result on every computer. But scores live in your browser and can be edited, so the game never calls them a verified ranking.

**Can I reproduce a run?**
Yes. Finished runs are saved in your browser; export one from My progress → Saved runs. Importing the file replays its actions and checks every digest. A challenge link reproduces the market, not your actions.

**What data does it collect?**
None. There is no server, no analytics and no third-party request. See [SECURITY.md](./SECURITY.md).

## Project status

Version 1.0.0, the first public release, came out on 2026-12-26 and includes everything described above. The live site is updated from `main` ([how deployment works](./docs/DEPLOYMENT.md)), and changes are listed in the [change log](./docs/CHANGELOG.md).

Ideas for later, such as a strategy builder, a research lab and in-browser scenario authoring, are optional proposals. None is started or promised; see the [roadmap](./docs/ROADMAP.md).

## Contributing

Bug reports, lessons, scenarios and fixes are welcome. Start with [CONTRIBUTING.md](./CONTRIBUTING.md); the [scenario authoring guide](./docs/SCENARIO_AUTHORING.md) walks through adding a scenario, and [examples/community](./examples/community/scenario-S90-quiet-open.json) has a complete worked example you can import. New here? Try a [good first issue](./docs/GOOD_FIRST_ISSUES.md). Help and the support policy: [docs/SUPPORT.md](./docs/SUPPORT.md). Please follow the [code of conduct](./CODE_OF_CONDUCT.md), and report security problems privately as [SECURITY.md](./SECURITY.md) describes.

This repository was built task by task from a written plan; [docs/TASKS.md](./docs/TASKS.md) records each task's verification, and [CLAUDE.md](./CLAUDE.md) holds the rules the AI coding agent follows.

## License

[MIT](./LICENSE). The game's only runtime dependencies are React and React DOM, both MIT.
