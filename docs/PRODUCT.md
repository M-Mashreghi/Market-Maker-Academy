# Product Requirements Document — Market Maker Academy / Arena

## Product in one sentence
A no-signup, free, open-source market-making **browser game** in which users quote prices, face simulated traders, manage inventory, discover why they won/lost and progress through practice, assessments and challenges.

## User problem
Many finance learners cannot intuitively see how spread, fill probability, inventory exposure, informed order flow and adverse selection interact. Existing market simulators can be too complex for newcomers, while quiz-only courses lack visceral decision feedback. This product makes the mechanism **playable, replayable and explainable**.

## Primary user personas
1. **Curious beginner:** wants a fast fun game with almost zero prerequisite knowledge. Needs 60-second onboarding, no credentials and compassionate explanations.
2. **Finance/engineering student:** wants learning and objective practice, course progression, deterministic lab scenarios and clear math.
3. **Quant interview candidate:** wants shorter timed decision challenges, pricing games, probability practice, history and improvement tracking.
4. **Open-source contributor/teacher:** wants to author new scenario packs, share a challenge code and inspect tested simulation mechanics.

## Top-level user journeys and screen routes
| Route (hash-safe) | Page | Must accomplish | Scope |
|---|---|---|---|
| `/#/` | Landing | Explain product; 1-click Try Demo | v0.1 |
| `/#/play` | Mode selection | Choose Classic / Storm / Informed | v0.1 |
| `/#/play/:runId` | Market terminal | Quote bid/ask, monitor market, execute decisions | v0.1 |
| `/#/result/:runId` | Debrief | Interpret portfolio, fills, drawdown, key mistakes | v0.1 |
| `/#/learn` | Curriculum | Find a lesson from levels 1–8 | v0.5 |
| `/#/learn/:lessonId` | Lesson | Study, interact, practice, record progress | v0.5 |
| `/#/scenarios` | Scenario library | Discover and start S01–S10 | v0.5 |
| `/#/exams` | Assessments | Choose knowledge or timed test | v0.5 |
| `/#/exams/:examId` | Exam session | Answer and see review at end | v0.5 |
| `/#/replay/:runId` | Replay | Scrub events and inspect each fill | v0.7 |
| `/#/stats` | My progress | Local personal history, mastery and bests | v1 |
| `/#/daily` | Daily Challenge | Join UTC daily seeded game, share challenge | v1 |
| `/#/settings` | Preferences | Language, accessibility, export/delete local records | v1 |

The authoritative route catalog, per-screen success criteria, design tokens and wireframes are in [INFORMATION_ARCHITECTURE.md](./INFORMATION_ARCHITECTURE.md) and `src/app/routes.ts` (TASK-0.5).

## UX commitments
- Responsive, high polish, first useful action within three interactions, no forced account, no blocking modal, strong keyboard support.
- Two interacting channels: **Quote** (inputs and risk) and **Observe** (chart, book, fills, explainers), with a one-click Simplified/Advanced display switch later.
- Progressive disclosure: first runs show a small subset of controls, and optional glossary reveals finance terms.
- Good failure states: quote rejected because available cash insufficient, inventory limit, crossed market, end-of-round, etc.
- Every post-game report separates **what happened** (facts), **possible reasons** (evidence) and **what to try** (learning link).

## Content and release requirements
- Eight levels, three lessons each = **24 lessons**; >=60 validated questions; 10 scenarios; offline/replay and local progress.
- Daily challenge is deterministic and shareable, **not a globally verified leaderboard**.
- English interface by default; English-only content and copy review.
- Built-in synthetic assets only, not live financial data or real-money transactions.

## Explicit non-goals for v1
No authentication, subscriptions, stock prices, genuine broker execution, claims of real-world profitability, multi-user authoritative competition, AI API requirement, or permissionless arbitrary script execution.

## Metrics to assess usefulness (without tracking users)
Avoid analytics beacons. Use volunteer feedback, GitHub issues/discussions, opted-in usability sessions and local-only personal feedback. Evaluate task completion, clarity of explanation, accessibility and whether users replay sessions—not fabricated global activity numbers.

## Core loop
**Learn optional → Pick scenario → Quote bid/ask and size → Observe order flow & fills → Manage exposure → Finish → Replay and diagnose → Try revised strategy or next challenge.**
