# Exam and grading protocol

## Types
1. Single-select concept questions (one correct answer and explanatory feedback for each option).
2. Multi-select questions (complete set graded deterministically, partial credit policy explicit per exam).
3. Numeric questions with unit, allowed tolerance and independent exact result.
4. Timed decisions in the actual market simulator (recorded virtual-time budget or explicitly user-facing real elapsed time for UI only).
5. Multi-seed capstone policy experiments (post-v1), no uncontrolled arbitrary code execution.

## Integrity rules
- Each question has a stable ID, schema version, learning objective, difficulty, source/reviewer status and feedback.
- Never leak answers in DOM before submission in graded mode (note: static client cannot guarantee adversarial secrecy; use honesty rather than anti-cheat claims).
  Status (TASK-5.7.5): views receive only a public question without key, explanation or tolerance (tested for every shipped question), the DOM shows no explanation before submission (unit and browser tests), and the quiz rules and the exams page say plainly that the answers ship inside the app and are not protected against cheating.
- Numeric inputs reject NaN, infinity, oversized numbers and ambiguous separator parsing; support negative values and zero when valid.
- For multiple-choice, shuffle choices with a seeded view RNG but preserve stable answer ids and grade from ids, not displayed position.
- An exam is not an official certification; a locally graded score is unverified.
- Important: a browser-only bundle cannot securely hide correct answers from a determined user. Do not advertise cheat-proof rankings.

## Timed clock (defined in TASK-2.5, used by timed decision exams since TASK-5.4)
`src/app/sessionClock.ts` defines two clock policies. `practice` (free play) allows pause and single rounds, and never moves more than one second of market time per timer tick, so a sleeping tab cannot skip the market ahead. `timed` is for later timed assessments: after Start there is no pause and no single rounds, and the clock catches up with real elapsed time after a delay. Tell the player both facts before the start. Neither policy can change a result: only the actions and the virtual times they were sent at matter.

## Timed decision exams (TASK-5.4)
`src/features/exams/decisionExams.ts` defines two exams on fixed scenarios and seeds (S03 with `examinventory01`, S05 with `examnews000001`), played on the `timed` clock: no pause, no single rounds, no review checkpoints, no coach. The budget is the scenario's virtual duration; the visible countdown and its screen-reader announcements (whole minutes, 30 s, 10 s, time up) follow virtual time. An attempt records scenario id and version, engine version, seed, time budget, end time, the full action log and the final result digest. The score is always computed by replaying that log through the same adapter as the desk and checking the digest, so the same decisions give the same score; a changed log, another seed, scenario version or engine version is refused with the reason. Score out of 100: result against a reference strategy run on the same market (40; 20 for matching it, plus or minus 20 per scale, where scale is the larger of the reference's absolute profit, its drawdown, and 100 ticks of one unit), risk as the largest position against the scenario limit (30), drawdown against the reference's (20), and fills against the reference's (10); risk and drawdown points are multiplied by participation, so doing nothing cannot earn them. The score and debrief appear only after the exam ends, are saved in this browser only, and are not a certificate.

## Mastery scheme (implemented in TASK-5.5)
Mastery is reported per skill tag of the lesson taxonomy (`src/content/mastery.ts`), not as one combined number, all in [0,100]. Evidence for a skill: every check question of a lesson carrying that tag, weighted by difficulty (beginner 1, intermediate 2, advanced 3), and every timed decision exam tagged with it (weight 3; inventory exam: inventory, risk, quotes; news exam: news, risk, quotes). A question is worth 1 when its last answer was right, 0.5 when it was right before but not last time, 0 when never right; an exam is worth its last score out of 100, which is already normalized against the scenario's limits and a reference strategy (see above), so raw P&L is never combined across scenarios. The skill score is the weighted mean over attempted items. Minimum evidence: at least 2 attempted items with a total weight of 4, otherwise the skill is shown as "Not enough evidence yet", so one easy item can never master a skill; a skill with no attempted item is "Not attempted yet", kept apart from low performance. Levels: 80 or more mastered, 50 or more developing, below that needs review. Review suggestions come only from skills with enough evidence that need review or are developing (weakest first): the lessons whose check questions were last answered wrongly, each lesson once, at most three. Everything is a pure function of the saved progress record and the shipped content, so the same record always gives the same mastery. The progress screen explains this rule next to the table.

## Question coverage checklist
Status (TASK-5.6): 61 shipped questions; every lesson has at least 2; every level has knowledge and application questions; 30 calculation, 11 market-event and 14 risk-misconception questions. `scripts/question_lint.py` enforces these rules in `python scripts/verify_examples.py`, and `docs/QUESTION_REVIEW_CHECKLIST.md` is the review list for changes.

Each of L01–L24 has at least 2 testable assessment targets; add extra items to reach >=60. At least 10 questions require real calculation, 10 require interpretation of a market event, and 10 test risk misconceptions. Review every option for ambiguous alternate answers and compute all numeric solutions independently.

## Feedback contract
Every returned grade includes `questionId`, `response`, `isCorrect`, `score`, `rationale`, `skillTags`, `nextLesson`, never only a number or generic verdict.
