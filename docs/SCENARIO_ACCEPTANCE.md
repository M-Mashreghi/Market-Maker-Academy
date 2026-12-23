# Scenario acceptance

The acceptance record for the ten registered scenarios (TASK-4.7). Every number below comes from real runs of the game engine through the game adapter, the same path the app uses; nothing is estimated. `src/test/scenario-acceptance.test.ts` regenerates the matrix from those runs and fails if this page and the runs disagree.

## Scripted players

Two simple players stand in for a cautious and a careless human. Neither is a recommended strategy.

- **Conservative:** quotes 1 unit 6 ticks each side of the public mark every 10 seconds, stops adding to a side once the position is 4 units from the start, and after any public headline cancels everything and waits 10 seconds.
- **Aggressive:** quotes 3 units 1 tick each side of the mark every 5 seconds and never manages its position.

Each plays every scenario on eleven seeds: the eight balance seeds (`balance1` to `balance8`) and the three QA seeds of the scenario (see [QA_SEEDS.md](./QA_SEEDS.md)).

## Matrix

<!-- acceptance:begin -->
| Scenario | Difficulty | Player | Seeds completed | Fills | Profit or loss | Seeds with a profit | Largest position / limit | Orders rejected (reasons) |
|---|---|---|---|---|---|---|---|---|
| S01 Classic | Beginner | conservative | 11 of 11 | 3 to 6 | -1.55 to +0.84 | 4 of 11 | 13 / 25 | 0 |
| S01 Classic | Beginner | aggressive | 11 of 11 | 14 to 25 | -0.89 to +1.30 | 7 of 11 | 24 / 25 | 11 (INSUFFICIENT_INVENTORY, POSITION_LIMIT) |
| S02 Tight or Wide? | Beginner | conservative | 11 of 11 | 2 to 6 | -2.54 to +0.88 | 5 of 11 | 14 / 25 | 0 |
| S02 Tight or Wide? | Beginner | aggressive | 11 of 11 | 18 to 24 | -1.52 to +1.12 | 5 of 11 | 23 / 25 | 7 (INSUFFICIENT_INVENTORY, POSITION_LIMIT) |
| S03 Inventory Trap | Intermediate | conservative | 11 of 11 | 0 to 4 | -0.77 to +1.25 | 3 of 11 | 3 / 12 | 0 |
| S03 Inventory Trap | Intermediate | aggressive | 11 of 11 | 18 to 41 | -7.10 to +0.70 | 2 of 11 | 12 / 12 | 56 (POSITION_LIMIT) |
| S04 Informed Traders | Intermediate | conservative | 11 of 11 | 4 to 12 | -4.51 to +5.92 | 7 of 11 | 14 / 25 | 0 |
| S04 Informed Traders | Intermediate | aggressive | 11 of 11 | 35 to 52 | -6.47 to +2.57 | 6 of 11 | 25 / 25 | 38 (INSUFFICIENT_INVENTORY, POSITION_LIMIT) |
| S05 Breaking News | Intermediate | conservative | 11 of 11 | 2 to 8 | -0.63 to +0.46 | 4 of 11 | 4 / 20 | 0 |
| S05 Breaking News | Intermediate | aggressive | 11 of 11 | 28 to 45 | -2.56 to +2.26 | 3 of 11 | 20 / 20 | 9 (POSITION_LIMIT) |
| S06 Liquidity Drought | Intermediate | conservative | 11 of 11 | 3 to 9 | -1.68 to +1.29 | 6 of 11 | 12 / 25 | 0 |
| S06 Liquidity Drought | Intermediate | aggressive | 11 of 11 | 6 to 11 | -1.78 to +0.80 | 5 of 11 | 18 / 25 | 0 |
| S07 Rival Market Maker | Advanced | conservative | 11 of 11 | 4 to 14 | -0.12 to +0.70 | 10 of 11 | 4 / 15 | 0 |
| S07 Rival Market Maker | Advanced | aggressive | 11 of 11 | 31 to 44 | -0.06 to +0.67 | 9 of 11 | 14 / 15 | 3 (POSITION_LIMIT) |
| S08 Latency Challenge | Advanced | conservative | 11 of 11 | 2 to 8 | -1.02 to +0.58 | 1 of 11 | 4 / 20 | 24 (UNKNOWN_ORDER) |
| S08 Latency Challenge | Advanced | aggressive | 11 of 11 | 32 to 41 | -5.18 to +1.68 | 3 of 11 | 18 / 20 | 69 (POSITION_LIMIT, UNKNOWN_ORDER) |
| S09 Volatility Storm | Advanced | conservative | 11 of 11 | 3 to 7 | -1.33 to +0.78 | 5 of 11 | 3 / 15 | 0 |
| S09 Volatility Storm | Advanced | aggressive | 11 of 11 | 30 to 50 | -3.34 to +0.72 | 2 of 11 | 15 / 15 | 20 (POSITION_LIMIT) |
| S10 Multi-Regime Tournament | Advanced | conservative | 11 of 11 | 4 to 8 | -1.13 to +0.92 | 6 of 11 | 4 / 20 | 0 |
| S10 Multi-Regime Tournament | Advanced | aggressive | 11 of 11 | 58 to 82 | -6.33 to +1.22 | 3 of 11 | 19 / 20 | 13 (POSITION_LIMIT) |
<!-- acceptance:end -->

## Baseline limits

- **Every run completes.** Both players finish every scenario on every seed (the "Seeds completed" column), and the session ends at the scenario length.
- **Limits hold.** No position ever passes the scenario's limit ("Largest position / limit"). Orders that would break it are rejected before they change anything, with the reason shown to the player (`POSITION_LIMIT`, or `INSUFFICIENT_INVENTORY` where short selling is not allowed). In S08 the delayed cancels of orders that were already filled are rejected as `UNKNOWN_ORDER`, which the debrief explains.
- **Every scenario gives the player fills.** At least one seed fills each player in every scenario; S03 can leave the conservative player with no fills at all, which is part of its lesson (a wide, small quote in a falling market rarely trades).

## No guaranteed profit

The objectives in each scenario are illustrative learning goals, not a promise of profit. In every scenario both scripted players lose money on at least one seed (the "Seeds with a profit" column is always below 11), and the test fails if that ever stops being true. Results here are synthetic: they say nothing about real markets.

## Review: fairness, playability and fail states

**Fairness.** All randomness comes from the run seed, so the same run link gives the same market. Other traders see only public information, except the informed trader in S04, whose private signal is the scenario's point. A test steps through every scenario second by second and checks that no private headline and no fair value ever reach the player's view or event log before the end; afterwards the reveal is available only in S04, whose reveal policy allows it, and every other scenario returns no reveal at all.

**Playability per scenario.**

| Scenario | What a player can do | Fail state the player can reach | Notes from the matrix |
|---|---|---|---|
| S01 Classic | Quote, cancel, trade at market from a starting position of 10 units | Selling more than held (no short selling), position limit 25 | Both players win on some seeds and lose on others |
| S02 Tight or Wide? | The same, in a busier market | The same | Tight quotes fill far more often; neither width wins every seed |
| S03 Inventory Trap | Quote and short sell while steady selling pushes the price down | Position limit 12, reached by the aggressive player on most seeds | The hardest beginner-to-intermediate step: the aggressive player profits on only 2 of 11 seeds |
| S04 Informed Traders | Quote against noise takers and a trader with a private signal | Position limit 25 | Widest spread of outcomes; the debrief reveals who traded against the player |
| S05 Breaking News | React to two public headlines, with review stops in practice | Position limit 20 | The conservative player cancels on news and keeps its position small |
| S06 Liquidity Drought | Quote in a thin market with few customers | Position limit 25, rarely approached | Few fills for everyone, by design |
| S07 Rival Market Maker | Compete with a rival quoting 2 ticks wide | Position limit 15 | Lenient on profit: both players profit on most seeds; the challenge is winning fills from the rival, which the debrief explains |
| S08 Latency Challenge | Every order and cancel arrives 2 seconds late | Late cancels, position limit 20 | The conservative player profits on only 1 of 11 seeds: cancelling late after news is costly |
| S09 Volatility Storm | Quote through a calm, stormy and calm market | Position limit 15, reached by the aggressive player | The debrief scores the three chapters separately |
| S10 Multi-Regime Tournament | Three chapters in one session, with review stops | Position limit 20 | The aggressive player trades more than in any other scenario (58 to 82 fills) |

**Fail states are explained, never silent.** Rejected orders show the reason on the desk; a session that ends with commands still on their way says so (S08); a run that cannot start (bad run link, invalid scenario file) shows an error instead of a market.

## Reference signatures (TASK-4.8)

`src/test/scenario-signatures.json` pins, for every scenario, its version, a SHA-256 hash of the scenario file (keys sorted, so formatting does not matter), the engine version, and two baseline seeds (the first two QA seeds). For each seed it records a no-action trace and a reference-policy trace (the second policy of the walkthrough): event and result digests, fills, profit or loss and the count of each player-visible event type. `src/test/scenario-signatures.test.ts` fails when a scenario file changes without a version bump (it names the scenario and asks for the bump), and whenever a trace no longer matches, so a scenario change cannot leave stale golden fixtures behind.

**Reveal boundaries.** For all ten scenarios the engine refuses a reveal while the run is going (`REVEAL_NOT_ALLOWED`); after the end only S04, whose reveal policy allows it, returns one.

**Fair comparison.** Two runs are comparable when they share scenario id, scenario version, engine version and seed; every run result records all four. With those equal, the fair value path and the news are identical whatever the player does (checked for every scenario between a no-action run and an active one), while other traders' orders may differ because they react to the player's quotes. A different seed gives a different market.

**Event counts and duration.** Measured on this machine with a player re-quoting every 5 seconds: between 290 events (S02, 90 seconds) and 1,081 events (S10, 3 minutes) per run, each simulated in well under a second. The test keeps every shipped scenario below 20,000 events and 60 events per simulated second. A scenario at the content limits (30 minutes, 50 agents, 300 arrivals a minute) produced 28,558 events in about 3 seconds and finished without a fault; the test keeps such a run below 500,000 events. The engine itself refuses runs longer than one hour or with more than 50 agents.

**Readable debriefs.** For every scenario the reference run is rendered as the player sees it; the test checks the standard panels, the scenario's objectives, no placeholder text (such as NaN or undefined), and exactly the scenario-specific parts: the reveal only for S04, chapters only for S09 and S10, and the delay summary only for S08.

## Changing a scenario

Any change to a scenario's market (agents, events, regimes, limits) changes these runs. Bump the scenario version, regenerate with `UPDATE_GOLDEN=1 npx vitest run src/test/scenario-acceptance.test.ts src/test/scenario-signatures.test.ts src/test/qa-seeds.test.ts src/test/scenario-fixtures.test.ts`, read the new matrix and update the review above if a claim no longer holds. New scenarios start from the template in [SCENARIO_AUTHORING.md](./SCENARIO_AUTHORING.md#contributor-template).
