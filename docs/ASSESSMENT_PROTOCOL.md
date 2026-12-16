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
- Numeric inputs reject NaN, infinity, oversized numbers and ambiguous separator parsing; support negative values and zero when valid.
- For multiple-choice, shuffle choices with a seeded view RNG but preserve stable answer ids and grade from ids, not displayed position.
- An exam is not an official certification; a locally graded score is unverified.
- Important: a browser-only bundle cannot securely hide correct answers from a determined user. Do not advertise cheat-proof rankings.

## Timed clock (defined in TASK-2.5, not offered to players yet)
`src/app/sessionClock.ts` defines two clock policies. `practice` (free play) allows pause and single rounds, and never moves more than one second of market time per timer tick, so a sleeping tab cannot skip the market ahead. `timed` is for later timed assessments: after Start there is no pause and no single rounds, and the clock catches up with real elapsed time after a delay. Tell the player both facts before the start. Neither policy can change a result: only the actions and the virtual times they were sent at matter.

## Mastery scheme — provisional, test before shipping
Report **Knowledge**, **Pricing**, **Risk**, and **Execution** separately, all in [0,100] with explicit normalization. Do not combine raw P&L across different volatility/starting capital without normalization. Declare penalties/constraints; no point inflation for large-risk strategies. Show a score explanation and benchmark context.

## Question coverage checklist
Each of L01–L24 has at least 2 testable assessment targets; add extra items to reach >=60. At least 10 questions require real calculation, 10 require interpretation of a market event, and 10 test risk misconceptions. Review every option for ambiguous alternate answers and compute all numeric solutions independently.

## Feedback contract
Every returned grade includes `questionId`, `response`, `isCorrect`, `score`, `rationale`, `skillTags`, `nextLesson`, never only a number or generic verdict.
