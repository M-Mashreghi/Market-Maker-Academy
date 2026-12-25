# Local setup

Requirements: Node 22 LTS (pinned in `.nvmrc`; Node 20+ works), a modern browser, and Python 3 for the plan checkers. No environment variables, accounts, API keys or servers are needed.

```bash
npm ci                  # install exact locked dependencies
npm run dev             # local dev server
npm run typecheck       # strict TypeScript, zero errors expected
npm run lint            # ESLint, includes src/core purity rules
npm run test            # Vitest unit and component tests (no network)
npm run build           # static production bundle in dist/
npm run test:e2e        # Playwright: Chromium and phone suites against a local preview of the build
npm run test:e2e:browsers # Playwright: the same suites in Firefox and WebKit
npm run verify          # typecheck + lint + test + build
npm run check:plan      # blueprint, example and governance validators
```

Playwright needs a Chromium build matching `@playwright/test` (pinned exactly in `package.json`). On a fresh machine run `npx playwright install chromium firefox webkit` once (`npm run test:e2e` needs Chromium and WebKit; `npm run test:e2e:browsers` needs Firefox and WebKit). The smoke tests fail if the page makes any request to a host other than the local preview server.

Blueprint validation alone:
```bash
python scripts/check_plan.py
python scripts/verify_examples.py
python scripts/check_governance.py
```

If a command fails, do not mark the related task done. Follow `CLAUDE.md` and the task file's Verification Log.
