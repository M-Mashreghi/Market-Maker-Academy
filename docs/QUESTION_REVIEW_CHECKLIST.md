# Question review checklist

Use this list for every new question and for every change to an existing one (TASK-5.6.5). A question moves from `draft` to `technical_review` only when each box is checked, and to `approved` only after a second person checks it again.

## Before you write
- [ ] The question tests one learning objective of its lesson (`lessonId`), and the lesson lists it in `checkQuestionIds`.
- [ ] `difficulty` matches the lesson level: levels 1 and 2 beginner, 3 to 5 intermediate, 6 to 8 advanced.
- [ ] `assesses` is `knowledge` (recalling a concept) or `application` (using it on numbers, a book or a market situation).
- [ ] `categories` lists every protocol category that applies: `calculation` (a real computation), `market_event` (interpreting something that happens in the market) and `risk_misconception` (a distractor that is a common wrong belief about risk).

## The key
- [ ] Compute the answer yourself, from the prompt alone, before reading the stored key. Write the computation in the explanation.
- [ ] Add the computation to `src/content/questionBank.test.ts` so the key is recomputed independently on every test run.
- [ ] Numeric answers: a whole number of ticks or units has `tolerance` 0; a decimal answer has a tolerance above 0 and at most 25% of the value; the `unit` is the one the prompt asks for.
- [ ] Order-entry answers: the book is valid (bids fall, asks rise, best bid below best ask), and the accepted price and quantity ranges contain every right answer and nothing else.

## Options and distractors
- [ ] Single select: exactly one option is right under any reasonable reading. Read each distractor and ask whether a careful learner could defend it.
- [ ] Multi select: at least one option is wrong, and the prompt says "which of these".
- [ ] Each distractor is a real mistake (a sign error, a missed step, a misconception), not filler; option texts are distinct.
- [ ] Options with an order (numbers, sizes) are listed in a sensible order; grading uses ids, never positions.

## Hints and explanation
- [ ] Hints (at most three) point at the method and never contain the answer or the right option's text.
- [ ] The explanation says why the key is right and, where useful, why the tempting distractor is wrong.
- [ ] No promise of profit, no claim about real markets, no advice to trade real money. English only.

## Run before committing
```
python scripts/verify_examples.py
python scripts/question_lint.py
npx vitest run src/content
```
The linter fails on a duplicate prompt, a lesson or skill with fewer than two questions, a level without both knowledge and application questions, fewer than 10 questions in a category, a hint that gives the answer away, a difficulty that does not match the level, or a tolerance outside the rules above.

## Changing a shipped question
- [ ] A change to the meaning, options or key increases `version`; a typo fix does not.
- [ ] Re-run the checklist for the changed parts and regenerate pinned fixtures only on purpose (`UPDATE_GOLDEN=1 npx vitest run src/test/quiz-variants.test.ts` when the question set of a level changes).
