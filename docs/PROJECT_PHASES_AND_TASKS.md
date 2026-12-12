# Project phases, tasks and dependency map

Generated from `docs/tasks/index.json`. Individual task files describe implementation contracts; `docs/TASKS.md` is the only execution-status authority.

| Phase | Focus | Tasks | Release |
|---|---|---:|---|
| 0 | Project governance and architecture | 7 | v1 |

## Phase 0 — Project governance and architecture

- [TASK-0.1](./tasks/TASK-0.1.md) **Project governance & task protocol** — Define scope and agent execution rules before implementation. Dependencies: none.
- [TASK-0.2](./tasks/TASK-0.2.md) **Repository and Vite/React scaffold** — Create the minimal browser application that builds locally without a server. Dependencies: `0.1`.
- [TASK-0.3](./tasks/TASK-0.3.md) **Domain contracts and architecture decisions** — Freeze initial domain vocabulary and immutable data contracts. Dependencies: `0.1`.
- [TASK-0.4](./tasks/TASK-0.4.md) **Unit and browser test infrastructure** — Make correctness verifiable from the first feature. Dependencies: `0.2`; `0.3`.
- [TASK-0.5](./tasks/TASK-0.5.md) **Information architecture and visual system** — Make the app usable by newcomers and attractive for GitHub demo. Dependencies: `0.2`.
- [TASK-0.6](./tasks/TASK-0.6.md) **Static deploy proof-of-concept** — Prove free zero-backend GitHub Pages hosting before deep development. Dependencies: `0.4`; `0.5`.
- [TASK-0.7](./tasks/TASK-0.7.md) **Blueprint schemas, example contracts and validation** — Make schema and reference fixtures usable by any implementation Dependencies: `0.3`; `0.4`.
| 1 | Deterministic simulation engine | 10 | v1 |

## Phase 1 — Deterministic simulation engine

- [TASK-1.1](./tasks/TASK-1.1.md) **Exact-price market domain primitives** — Avoid floating-point accounting and undefined market states. Dependencies: `0.3`; `0.4`.
- [TASK-1.2](./tasks/TASK-1.2.md) **Seeded random generator and virtual clock** — Ensure identical scenarios replay identically on all platforms. Dependencies: `1.1`.
- [TASK-1.3](./tasks/TASK-1.3.md) **Price-time priority order book** — Support truthful executions in a minimal discrete limit order book. Dependencies: `1.1`; `1.2`.
- [TASK-1.4](./tasks/TASK-1.4.md) **Portfolio and cash ledger** — Reconcile order fills, cash, inventory, fees and P&L. Dependencies: `1.1`; `1.3`.
- [TASK-1.5](./tasks/TASK-1.5.md) **Fair value, volatility and news processes** — Generate controllable synthetic market regimes. Dependencies: `1.2`.
- [TASK-1.6](./tasks/TASK-1.6.md) **Pluggable market-agent system** — Generate believable exogenous order flow without live feeds. Dependencies: `1.3`; `1.5`.
- [TASK-1.7](./tasks/TASK-1.7.md) **Risk rules and position constraints** — Prevent illegal positions and explain rejections. Dependencies: `1.4`.
- [TASK-1.8](./tasks/TASK-1.8.md) **Market simulation orchestrator** — Make one authoritative engine API for game, lessons and exams. Dependencies: `1.4`; `1.6`; `1.7`.
- [TASK-1.9](./tasks/TASK-1.9.md) **Determinism and invariant verification** — Treat market model correctness as a release blocker. Dependencies: `1.8`.
- [TASK-1.10](./tasks/TASK-1.10.md) **Order reservation and ledger reconciliation** — Prove simultaneous two-sided quotes obey pre-trade exposure budgets Dependencies: `1.7`; `1.9`; `0.7`.
| 2 | Playable browser game | 8 | v1 |

## Phase 2 — Playable browser game

- [TASK-2.1](./tasks/TASK-2.1.md) **Application shell and navigation** — Deliver an intuitive responsive navigation spine. Dependencies: `0.5`; `0.6`.
- [TASK-2.2](./tasks/TASK-2.2.md) **Guest onboarding and game mode selection** — Get a new user into a playable scenario without friction. Dependencies: `2.1`; `1.8`.
- [TASK-2.3](./tasks/TASK-2.3.md) **Accessible bid/ask quote editor** — Let a player intuitively set two-sided prices and sizes. Dependencies: `2.2`; `1.8`.
- [TASK-2.4](./tasks/TASK-2.4.md) **Price chart and market depth view** — Render an understandable changing market without visual overload. Dependencies: `2.3`.
- [TASK-2.5](./tasks/TASK-2.5.md) **Round controls and virtual-time presentation** — Connect human actions to a fair deterministic round loop. Dependencies: `2.3`; `1.8`.
- [TASK-2.6](./tasks/TASK-2.6.md) **Trade tape, inventory and event feedback** — Explain visible consequences of player actions. Dependencies: `2.4`; `2.5`.
- [TASK-2.7](./tasks/TASK-2.7.md) **Complete first playable game loop** — Ship end-to-end vertical slice before broad content. Dependencies: `2.6`; `1.9`.
- [TASK-2.8](./tasks/TASK-2.8.md) **Guided play hints and accessible event debrief** — Make the first session understandable to a non-finance user Dependencies: `2.7`; `1.10`.
| 3 | Interactive market-making academy | 7 | v1 |

## Phase 3 — Interactive market-making academy

- [TASK-3.1](./tasks/TASK-3.1.md) **Lesson schema and interactive lesson renderer** — Make curriculum authored as reusable data rather than components per lesson. Dependencies: `2.1`.
- [TASK-3.2](./tasks/TASK-3.2.md) **Levels 1–2: basics and fair value** — Teach essential terms and probabilistic pricing. Dependencies: `3.1`; `2.7`.
- [TASK-3.3](./tasks/TASK-3.3.md) **Levels 3–4: quoting and order book** — Explain two-sided quoting and execution mechanics. Dependencies: `3.2`; `2.7`.
- [TASK-3.4](./tasks/TASK-3.4.md) **Levels 5–6: risk and dynamic markets** — Explain adverse selection and risk in changing markets. Dependencies: `3.3`.
- [TASK-3.5](./tasks/TASK-3.5.md) **Levels 7–8: quant models and research** — Offer advanced progression without requiring coding in browser. Dependencies: `3.4`.
- [TASK-3.6](./tasks/TASK-3.6.md) **Offline progress and mastery tracking** — Remember learning without accounts or cloud data. Dependencies: `3.1`; `3.2`.
- [TASK-3.7](./tasks/TASK-3.7.md) **Curriculum content and math audit** — Verify each of the 24 lessons and numeric worked examples Dependencies: `3.5`; `3.6`; `0.7`.
| 4 | Market scenario design | 8 | v1 |

## Phase 4 — Market scenario design

- [TASK-4.1](./tasks/TASK-4.1.md) **Versioned scenario contract and loader** — Allow new challenges to be added with data files. Dependencies: `1.8`; `2.7`.
- [TASK-4.2](./tasks/TASK-4.2.md) **Classic quoting scenarios S01–S02** — Provide accessible introduction to quoting and spread decisions. Dependencies: `4.1`.
- [TASK-4.3](./tasks/TASK-4.3.md) **Risk scenarios S03–S04** — Create inventory and informed-flow challenges. Dependencies: `4.1`; `1.7`.
- [TASK-4.4](./tasks/TASK-4.4.md) **Shock and liquidity scenarios S05–S06** — Teach reactions to sudden and thin-market changes. Dependencies: `4.1`; `1.5`.
- [TASK-4.5](./tasks/TASK-4.5.md) **Competitor and latency scenarios S07–S08** — Create advanced strategic pressure from rivals and delays. Dependencies: `4.1`; `1.6`.
- [TASK-4.6](./tasks/TASK-4.6.md) **High volatility and tournament S09–S10** — Complete launch scenario catalog. Dependencies: `4.2`; `4.3`; `4.4`; `4.5`.
- [TASK-4.7](./tasks/TASK-4.7.md) **Scenario balance, trust and author documentation** — Prevent broken or misleading challenges. Dependencies: `4.6`.
- [TASK-4.8](./tasks/TASK-4.8.md) **Scenario golden seeds and difficulty audit** — Make ten scenario packs reproducible, fair and engaging Dependencies: `4.7`; `1.10`.
| 5 | Objective assessment and skill tracking | 7 | v1 |

## Phase 5 — Objective assessment and skill tracking

- [TASK-5.1](./tasks/TASK-5.1.md) **Question bank and assessment schema** — Make questions reusable and verifiably gradable. Dependencies: `3.1`; `0.3`.
- [TASK-5.2](./tasks/TASK-5.2.md) **Deterministic MCQ and numeric grading** — Score objective answers without using generative AI. Dependencies: `5.1`.
- [TASK-5.3](./tasks/TASK-5.3.md) **Quiz experience, hints and review** — Make tests accessible, informative and fast. Dependencies: `5.2`; `2.1`.
- [TASK-5.4](./tasks/TASK-5.4.md) **Timed decision-making examination** — Measure applied market making under a fixed scenario. Dependencies: `5.3`; `4.1`.
- [TASK-5.5](./tasks/TASK-5.5.md) **Mastery scoring and practice recommendations** — Use assessments to identify next learning need. Dependencies: `5.3`; `3.6`.
- [TASK-5.6](./tasks/TASK-5.6.md) **Launch question set and grading audit** — Deliver a trustworthy general-purpose assessment catalog. Dependencies: `5.4`; `5.5`.
- [TASK-5.7](./tasks/TASK-5.7.md) **Assessment coverage and grader adversarial audit** — Ensure meaningful knowledge evaluation rather than untested answers Dependencies: `5.6`; `3.7`.
| 6 | Replay, analytics and debugging | 7 | v1 |

## Phase 6 — Replay, analytics and debugging

- [TASK-6.1](./tasks/TASK-6.1.md) **Event log serialization and replay controls** — Enable trustworthy playback of earlier decisions. Dependencies: `1.9`; `2.7`.
- [TASK-6.2](./tasks/TASK-6.2.md) **Performance analytics and risk metrics** — Calculate metrics that help users understand performance. Dependencies: `6.1`.
- [TASK-6.3](./tasks/TASK-6.3.md) **Reference bots and fair benchmark comparisons** — Provide useful comparisons without implying profit guarantees. Dependencies: `6.2`; `4.7`.
- [TASK-6.4](./tasks/TASK-6.4.md) **Rule-based educational diagnostics** — Explain key mistakes without an expensive AI dependency. Dependencies: `6.2`.
- [TASK-6.5](./tasks/TASK-6.5.md) **Results, charts and run comparison** — Give each completed session a useful takeaway. Dependencies: `6.3`; `6.4`.
- [TASK-6.6](./tasks/TASK-6.6.md) **Import/export and client-side persistence** — Make runs portable and protect user privacy. Dependencies: `6.1`; `6.5`.
- [TASK-6.7](./tasks/TASK-6.7.md) **Replay hardening and malformed-import testing** — Defend against corrupt or malicious user-provided replay files Dependencies: `6.6`; `0.7`.
| 7 | Daily challenge and shareable play | 6 | v1 |

## Phase 7 — Daily challenge and shareable play

- [TASK-7.1](./tasks/TASK-7.1.md) **Offline daily UTC challenge selection** — Offer a recurring reason to return without server infrastructure. Dependencies: `4.7`; `6.3`.
- [TASK-7.2](./tasks/TASK-7.2.md) **Challenge share codes and deep links** — Let users send challenges to friends without accounts. Dependencies: `7.1`; `6.6`.
- [TASK-7.3](./tasks/TASK-7.3.md) **Personal bests and local achievements** — Give player progress without misleading global rankings. Dependencies: `7.1`; `3.6`.
- [TASK-7.4](./tasks/TASK-7.4.md) **Community scenario import and sandboxing** — Permit safe non-code user-generated challenges. Dependencies: `4.1`; `6.6`.
- [TASK-7.5](./tasks/TASK-7.5.md) **Sharing UX and honest community design** — Encourage organic GitHub discovery without fake leaderboards. Dependencies: `7.2`; `7.3`.
- [TASK-7.6](./tasks/TASK-7.6.md) **UTC daily challenge and local-score fairness** — Prevent misleading competition claims and timezone drift Dependencies: `7.5`; `6.7`.
| 8 | Accessibility, privacy and English-only polish | 8 | v1 |

## Phase 8 — Accessibility, privacy and English-only polish

- [TASK-8.1](./tasks/TASK-8.1.md) **English-only editorial and content audit** — Make every route and learning module readable in consistent English. Dependencies: `2.7`; `3.2`.
- [TASK-8.2](./tasks/TASK-8.2.md) **Responsive and accessibility audit** — Ensure beginners and mobile users can play. Dependencies: `2.7`; `5.3`.
- [TASK-8.3](./tasks/TASK-8.3.md) **Reduced motion, screen reader and keyboard controls** — Prevent the visual market from excluding users. Dependencies: `8.2`.
- [TASK-8.4](./tasks/TASK-8.4.md) **Offline PWA and resilient storage** — Make the game usable with unreliable connections and free static hosting. Dependencies: `6.6`; `8.1`.
- [TASK-8.5](./tasks/TASK-8.5.md) **Performance and rendering optimization** — Keep gameplay smooth while processing long event logs. Dependencies: `6.1`; `8.4`.
- [TASK-8.6](./tasks/TASK-8.6.md) **Security, privacy and dependency review** — Protect players despite serverless architecture. Dependencies: `8.4`; `7.4`.
- [TASK-8.7](./tasks/TASK-8.7.md) **Cross-browser quality and release candidate gate** — Verify complete experience before public release. Dependencies: `8.3`; `8.5`; `8.6`.
- [TASK-8.8](./tasks/TASK-8.8.md) **English-only product and static privacy gate** — Enforce single-language shipping and no tracking policy Dependencies: `8.7`; `3.7`; `5.7`.
| 9 | Open-source release and deployment | 6 | v1 |

## Phase 9 — Open-source release and deployment

- [TASK-9.1](./tasks/TASK-9.1.md) **Comprehensive GitHub Actions CI** — Prevent broken contributions from reaching default branch. Dependencies: `8.7`.
- [TASK-9.2](./tasks/TASK-9.2.md) **GitHub Pages production deployment** — Offer a live free demo users can access from README. Dependencies: `9.1`; `0.6`.
- [TASK-9.3](./tasks/TASK-9.3.md) **Open-source README, demos and onboarding** — Make the GitHub repository instantly understandable. Dependencies: `9.2`.
- [TASK-9.4](./tasks/TASK-9.4.md) **OSS policy, licensing and contribution system** — Invite useful contributions while protecting quality. Dependencies: `9.3`.
- [TASK-9.5](./tasks/TASK-9.5.md) **v1 release audit and publish checklist** — Only announce features that exist and are tested. Dependencies: `9.4`; `5.6`; `6.6`; `7.5`.
- [TASK-9.6](./tasks/TASK-9.6.md) **Contributor onboarding and playable open-source launch** — Turn the release into an approachable GitHub project Dependencies: `9.5`; `8.8`.
| 10 | Future feature proposals (RFC only) | 6 | post-v1-rfc |

## Phase 10 — Future feature proposals (RFC only)

- [TASK-10.1](./tasks/TASK-10.1.md) **Optional safe strategy builder DSL** — Explore advanced player-authored strategies without arbitrary execution. Dependencies: `9.5`.
- [TASK-10.2](./tasks/TASK-10.2.md) **Optional real-time multiplayer arenas** — Assess server-based fair competitive modes later. Dependencies: `9.5`.
- [TASK-10.3](./tasks/TASK-10.3.md) **Optional verified leaderboard service** — Distinguish globally verified scores from local claims. Dependencies: `9.5`.
- [TASK-10.4](./tasks/TASK-10.4.md) **Optional historical public market data adapter** — Allow research with appropriately licensed historical inputs. Dependencies: `9.5`.
- [TASK-10.5](./tasks/TASK-10.5.md) **Optional advanced financial products and markets** — Expand beyond a single synthetic equity-like asset when core is mature. Dependencies: `9.5`.
- [TASK-10.6](./tasks/TASK-10.6.md) **Optional AI teaching assistant** — Add explanation assistance only if users need it. Dependencies: `9.5`.
| 11 | Advanced simulation research lab (optional) | 8 | post-v1-rfc |

## Phase 11 — Advanced simulation research lab (optional)

- [TASK-11.1](./tasks/TASK-11.1.md) **Advanced deterministic latency and queue analysis** — Model timing delays without using network round-trip as game time Dependencies: `9.6`.
- [TASK-11.2](./tasks/TASK-11.2.md) **Calibratable synthetic agent distributions** — Allow explainable adjustable microstructure without real data dependence Dependencies: `11.1`.
- [TASK-11.3](./tasks/TASK-11.3.md) **Safe declarative strategy scripting** — Expose a constrained strategy DSL without arbitrary JavaScript execution Dependencies: `10.1`; `11.1`.
- [TASK-11.4](./tasks/TASK-11.4.md) **Strategy experiment runner and parameter sweeps** — Compare strategies across controlled synthetic conditions Dependencies: `11.2`; `11.3`.
- [TASK-11.5](./tasks/TASK-11.5.md) **Two-asset hedging educational prototype** — Explore basic cross-asset inventory exposure without real trading Dependencies: `11.4`.
- [TASK-11.6](./tasks/TASK-11.6.md) **Post-fill markout and adverse-selection explorer** — Explain what happens after simulated customer executions Dependencies: `11.1`; `6.2`.
- [TASK-11.7](./tasks/TASK-11.7.md) **Synthetic market data laboratory** — Generate and validate synthetic microstructure traces Dependencies: `11.2`; `10.4`.
- [TASK-11.8](./tasks/TASK-11.8.md) **Advanced research lab release audit** — Gate optional research features behind robust correctness Dependencies: `11.4`; `11.5`; `11.6`; `11.7`.
| 12 | Community creators and scenario packs (optional) | 7 | post-v1-rfc |

## Phase 12 — Community creators and scenario packs (optional)

- [TASK-12.1](./tasks/TASK-12.1.md) **In-browser scenario authoring wizard** — Help non-programmers build safe market scenarios Dependencies: `9.6`; `7.4`.
- [TASK-12.2](./tasks/TASK-12.2.md) **Community scenario pack validation** — Make contributed scenario packs deterministic and reviewable Dependencies: `12.1`.
- [TASK-12.3](./tasks/TASK-12.3.md) **Interactive lesson authoring tools** — Allow community educational contributions with a defined review path Dependencies: `12.1`; `3.7`.
- [TASK-12.4](./tasks/TASK-12.4.md) **Portable pack sharing and import** — Exchange lesson and scenario packs without accounts Dependencies: `12.2`; `12.3`.
- [TASK-12.5](./tasks/TASK-12.5.md) **Arena challenge packs and local leagues** — Let friends exchange consistent challenge sets without fake authority Dependencies: `7.6`; `12.4`.
- [TASK-12.6](./tasks/TASK-12.6.md) **Contributor toolkit and documentation microsite** — Lower friction to contribute lessons and scenarios Dependencies: `9.6`; `12.4`.
- [TASK-12.7](./tasks/TASK-12.7.md) **Community extension release review** — Audit maintainability of optional authoring ecosystem Dependencies: `11.8`; `12.5`; `12.6`.

## Rules for plan edits

Changing IDs/dependencies/release classification requires one explicit plan change and a new ADR when it changes architecture. Regenerate tracker and phase text consistently; do not mark tasks complete during planning.
