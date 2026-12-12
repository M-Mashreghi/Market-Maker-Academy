# Verification strategy and quality gates

## Mandatory test layers
1. **Pure-core unit tests (Vitest):** integer price/cash arithmetic, order priority, partial fills, cancel/reject, fees, risk limits, market value process, agent visibility.
2. **Determinism/golden fixtures:** fixed seed and action log gives byte-stable ordered state/fill results; test same results after pause/replay, independent of UI render cadence.
3. **Content validation:** lesson/scenario/question JSON schemas, unique IDs, valid keys, math tolerances, referenced scenarios, no hidden info in public UI.
4. **React/component tests:** quote form validation, result view, translated labels, import error display, keyboard focus.
5. **E2E Playwright:** new visitor → game mode → quote → fills → finish → replay; lessons and exam path; offline return after cached visit; hash-route Pages subpath smoke.
6. **Security/robustness:** malformed JSON, huge events, malicious share codes, invalid amounts, local storage denied, unexpected scenario agent output.
7. **Accessibility/performance:** automated accessibility audit and manual keyboard/screen reader checks; 10k-event data stress benchmark with baseline environment recorded.

## Quality commands (introduced in TASK-0.2 to TASK-0.4)
```bash
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright test
python scripts/check_plan.py
```
Before scaffold exists, only the final Python command is expected to run. Record unrun tests honestly.

## Golden cases
- Buy 2 @ 100.00, sell 1 @ 101.00, mark remaining 1 @ 99.00, with explicitly accounted fees: compute equity and reconcile with fills.
- Two same-price resting bids A before B: first seller fills A before B.
- Market buy of size larger than available asks: fill available depth then cancel residual.
- Canceled or rejected order never fills later; invalid no-cash/no-inventory action does not mutate state.
- Same seed + actions + version yields identical event hashes over repeated runs in a browser and Node.
- Benchmark cannot access hidden fair value ahead of allowed time.

## Test evidence policy
Do not claim "all tests pass" without logging exact command and actual output/exit code. When tooling is unavailable, leave task incomplete or blocked and specify missing prerequisites.
