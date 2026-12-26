# Good first issues

TASK-9.6.3. Small, safe tasks for new contributors. Each names the files to change and the test that proves it done, and none changes an engine rule or a pinned replay digest. The maintainer opens each as a GitHub issue with the `good first issue` label (docs/LABELS.md); the text below is ready to paste.

## 1. Record Linux visual baselines

`e2e/visual.spec.ts` has screenshots for Windows only and skips elsewhere (KNOWN_LIMITATIONS.md 16).

- Change: run `npx playwright test e2e/visual.spec.ts --project=chromium --update-snapshots` on Linux (or take the images from a CI run's artifact), commit the `*-chromium-linux.png` files, and allow `linux` in the spec's platform skip.
- Done when: `npm run test:e2e` passes twice in a row on Linux and the CI job runs the visual tests instead of skipping them.
- Labels: `good first issue`, `area: tooling`.

## 2. A third check question for a lesson that has two

Eleven lessons have two check questions (L01, L04, L05, L07, L08, L09, L11, L12, L18, L19, L23); the other thirteen have three. One issue per lesson.

- Change: add one `content/questions/question-QXXX.json` (next free id) and list it in the lesson's `checkQuestionIds`, following CONTRIBUTING.md "A question".
- Done when: `python scripts/question_lint.py` and `npm run test` pass, and docs/CURRICULUM_AUDIT.md lists the new question.
- Labels: `good first issue`, `area: content`.

## 3. Dark-mode README screenshots

The README shows light-mode screenshots only.

- Change: in `e2e/capture.spec.ts`, also capture the desk and debrief with `colorScheme: 'dark'` as `docs/media/desk-dark.png` and `debrief-dark.png`, and add them to the README with alt text.
- Done when: `MMA_CAPTURE=1 npx playwright test e2e/capture.spec.ts --project=chromium` passes and `src/test/open-source.test.ts` is updated to expect the new images.
- Labels: `good first issue`, `area: docs`.

## 4. Glossary term for a word used in a lesson but not defined

The glossary has 47 terms (`content/glossary-terms.json`).

- Change: pick a market-making word a lesson uses in plain text, add a term with a one-sentence definition, and link it from the lesson with `[[term]]`.
- Done when: `npm run test` passes (the loader refuses unknown links) and the term shows in the academy glossary.
- Labels: `good first issue`, `area: content`.

## 5. Try the worked example from the Community panel

Contributors currently find `examples/community/scenario-S90-quiet-open.json` through the docs only.

- Change: in `src/features/community/CommunityPanel.tsx`, next to "Download the scenario template", add a button that downloads the worked example (imported as JSON at build time, like the template).
- Done when: a test in `src/features/community/CommunityPanel.test.tsx` checks the button downloads a file that `parseScenarioImport` accepts, and the axe checks still pass.
- Labels: `good first issue`, `area: ui`.
