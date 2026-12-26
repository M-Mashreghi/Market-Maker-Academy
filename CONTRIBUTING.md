# Contributing to Market Maker Academy

Thank you for helping. This is a free, volunteer, open-source learning game, and useful contributions come in many sizes: a clear bug report, a corrected lesson sentence, a new scenario or a fix.

By contributing you agree that your work is released under the [MIT License](./LICENSE), and you agree to follow the [code of conduct](./CODE_OF_CONDUCT.md).

## Ground rules

These keep the game honest and the replays exact. A change that breaks one will not be merged.

- **The engine stays pure.** `src/core` is deterministic TypeScript: no React, DOM, storage, network, `Date.now` or `Math.random`. Prices are integer ticks, quantities integers, cash whole cents.
- **Real fills only.** Every number a player sees comes from the engine's events. No invented profit, fills or rankings.
- **Hidden information stays hidden** until the debrief reveals it.
- **No server, tracking, accounts or real money.** Adding a backend, telemetry, live data or multiplayer needs a design decision first (see [docs/DECISIONS](./docs/DECISIONS/README.md)); open an issue to discuss it.
- **English only** for UI text, docs, comments and file names (see [Translations](#translations)).
- **Accessible by default**: every control has a name, works with a keyboard and has a visible focus.

## Set up

Node 22 (20+ works), npm and Python 3:

```sh
git clone https://github.com/M-Mashreghi/Market-Maker-Academy.git
cd Market-Maker-Academy
npm ci
npx playwright install chromium firefox webkit
npm run dev
```

More detail: [docs/setup/LOCAL_DEVELOPMENT.md](./docs/setup/LOCAL_DEVELOPMENT.md).

## Before you open a pull request

Run what CI runs ([docs/CI.md](./docs/CI.md) has the full list):

```sh
python scripts/check_plan.py
python scripts/verify_examples.py
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
```

Each must exit with code 0. Then:

- Keep the change focused on one thing, with tests for new behavior and for one invalid or edge case.
- If you change an engine rule, the golden replay tests will fail on purpose. Say why in the pull request and update the pinned values only when the change is intended (`UPDATE_GOLDEN=1`, see the test file).
- Update the doc that describes what you changed.
- Fill in the pull request template. CI runs on every pull request.

## Reporting bugs and ideas

Use the issue templates: **Bug report** (with the steps, the browser, and the run link or exported run file if a session is involved) or **Idea or content suggestion**. A run link or file lets anyone replay exactly what you saw. For security problems, do not open a public issue; follow [SECURITY.md](./SECURITY.md).

## Adding content

All content is JSON under `content/`, bundled at build time and validated on load. Adding content does not need engine or grading code changes.

### A scenario

Follow [docs/SCENARIO_AUTHORING.md](./docs/SCENARIO_AUTHORING.md). In short: copy [docs/templates/scenario-template.json](./docs/templates/scenario-template.json) to `content/scenarios/scenario-SXX.json`, fill it in, run the validators and tests, pin fixture seeds, and check the acceptance matrix shows no guaranteed profit. Every valid file in `content/scenarios/` becomes playable automatically; an invalid one is listed on the Scenarios screen with the reason. A complete worked example, checked by a test, is [examples/community/scenario-S90-quiet-open.json](./examples/community/scenario-S90-quiet-open.json). You can also try a file in the app before adding it: Scenarios → Community scenarios lets you import it, shows why it is refused if it is, and lets you review and play it in that tab.

### A lesson

1. Copy a lesson of similar shape from `content/lessons/` to `lesson-LXX.json` with the next free id, `version: 1` and `schemaVersion: 2`. The schema is enforced by `src/content/schema.ts`; [docs/CONTENT_SPEC.md](./docs/CONTENT_SPEC.md) sets the editorial rules.
2. Add its id to a level in `content/course-academy.json`, list its prerequisites, and link scenarios and glossary terms that exist (the loader refuses unknown ids).
3. Work every number in it by hand; `src/content/curriculum.test.ts` checks examples and links. Add its row to [docs/CURRICULUM_AUDIT.md](./docs/CURRICULUM_AUDIT.md).
4. When you change a published lesson's meaning, raise its `version`; saved progress keys on id and version.

Lesson markup is a small safe subset: paragraphs, `- ` list items, `**bold**`, `*emphasis*`, `` `code` `` and glossary links `[[term]]` or `[[term|label]]` (`src/content/markup.tsx`). Anything else, HTML included, is shown as literal text.

### A question

Copy a file in `content/questions/` to the next free `question-QXXX.json`, reference it from a lesson, and run `python scripts/question_lint.py` and `npm run test`. Each question needs one objectively correct answer, its assumptions, a hint that does not give it away and feedback per option. [docs/QUESTION_REVIEW_CHECKLIST.md](./docs/QUESTION_REVIEW_CHECKLIST.md) is the reviewer's list.

### Translations

Version 1 is English only, by design: one reviewed text, one set of tests that check it (`src/test/english-copy.test.tsx`), and no translation files. Translations are welcome as a proposal: open an issue describing the language and who will review it. Adding them needs a design decision covering how text is stored, how lessons and numbers stay correct in each language, and how the checks cover them.

## Labels

Issues and pull requests use the labels in [docs/LABELS.md](./docs/LABELS.md). `good first issue` marks small, well-described tasks with a clear test; [docs/GOOD_FIRST_ISSUES.md](./docs/GOOD_FIRST_ISSUES.md) lists the current ones. Maintainers release with [docs/MAINTAINER_RELEASE_CHECKLIST.md](./docs/MAINTAINER_RELEASE_CHECKLIST.md); support is described in [docs/SUPPORT.md](./docs/SUPPORT.md).

## Versions and breaking changes

See [docs/VERSIONING.md](./docs/VERSIONING.md). Changes that would stop old run files, links or saved data from working need a version bump and a note in [docs/CHANGELOG.md](./docs/CHANGELOG.md).
