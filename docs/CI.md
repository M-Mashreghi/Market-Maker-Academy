# Continuous integration and local checks

TASK-9.1. Workflow: `.github/workflows/ci.yml`. Contract test: `config/workflows.test.ts`.

## When CI runs

On every pull request to `main`, and when started from the Actions tab ("CI" → "Run workflow"). It does not run on each push to `main`, so direct pushes spend no Actions minutes; to change that, add `push: branches: [main]` under `on:`. A failing job fails the pull request's checks; making those checks required before merging is a branch protection setting the owner chooses.

CI is read-only: `contents: read`, no secrets, checkout without stored credentials, and no deployment. Deployment (`pages.yml`) and the dependency audit (`audit.yml`) run only when the owner starts them.

## Jobs

| Job | Steps |
|---|---|
| Plan, types, lint, unit tests and build | `npm ci`; plan, examples, governance, plan self-tests and the reference PRNG; question lint and curriculum matrix; `npm run typecheck`, `lint`, `test`, `build`, `audit:deps` |
| Browser tests (chromium) | `npm run test:e2e`: every suite in Chromium, the phone suites (Pixel 7 in Chromium, iPhone 14 in WebKit) and visual baselines |
| Browser tests (firefox-webkit) | `npm run test:e2e:browsers`: every suite in Firefox and WebKit |

On a failure the browser jobs upload `test-results/` (a screenshot of each failing test, plus Playwright's error context) as an artifact kept for 7 days. In CI, Playwright retries a failed test once and uses its default worker count.

## Toolchain

- Node from `.nvmrc` (22) via `actions/setup-node`, with the npm cache keyed by `package-lock.json`.
- Dependencies installed with `npm ci`, exactly as the lockfile pins them (SHA-512 integrity per package).
- Python 3.11 for the plan and content scripts (standard library only).
- Playwright browsers cached under `~/.cache/ms-playwright`, keyed by the lockfile, so a Playwright upgrade downloads matching browsers.
- Actions pinned to major versions (`checkout@v4`, `setup-node@v4`, `setup-python@v5`, `cache@v4`, `upload-artifact@v4`).
- Visual baselines exist for Windows Chromium only. On Linux the first run records its own and checks nothing; commit those from a CI artifact to compare later runs (KNOWN_LIMITATIONS.md 16).

## Exact local commands

From a clean checkout, with Node 22 and Python 3.11 or newer:

```sh
npm ci
npx playwright install chromium firefox webkit
python scripts/check_plan.py
python scripts/verify_examples.py
python scripts/check_governance.py
python -m unittest discover -s scripts/tests
python scripts/reference/prng_reference.py
python scripts/question_lint.py
python scripts/curriculum_matrix.py
npm run typecheck
npm run lint
npm run test
npm run build
npm run audit:deps
npm run test:e2e
npm run test:e2e:browsers
```

Each must exit with code 0. On Linux or macOS, use `python3` where `python` is not Python 3. `npm run test:e2e` builds the site and serves it on port 4173 itself. Locally Playwright uses at most four workers (two for Firefox and WebKit), because more parallel browsers ran out of memory on a development machine.
