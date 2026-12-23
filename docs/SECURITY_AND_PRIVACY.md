# Security, privacy and honesty by design

## Offline/local-first commitments
The v1 site requires no account, cookies for tracking, cloud user database, remote analytics, broker keys or external model service. All user progress and runs remain in-browser unless exported/shared by user action. Provide export and delete controls; document browser storage expiration/incognito limits.

**No server upload (TASK-6.6.5).** The app makes no network request with player data: there is no upload endpoint, no account and no sync. Learning progress and the last 20 finished runs are saved only in this browser's IndexedDB (or in memory for the tab when the browser refuses storage, for example in a private window, and the screen says so). Data leaves the device only when the player downloads a file or copies a share summary themselves. My progress offers per-run download and delete, "Download all saved runs", "Delete all saved runs" (with confirmation), and export and reset of learning progress. Browsers may clear site storage under pressure or in private windows; download a run to keep it.

**Sharing (TASK-7.5).** The debrief builds a summary text and an SVG summary image from the run's own local analytics. Defaults leave out the seed and trade details; a source link is included by default and can be unticked. Every summary ends with "Local, unverified personal result; not a ranking." Sharing uses the device's share sheet where the browser offers one, else copying (with the text selected for manual copying when the clipboard is blocked), or saving the image file. The footer links to the project's source and issue pages; following them is the reader's choice and the app never contacts them.

**No tracking and no account (TASK-8.6.2).** There is no sign-in, no account, no cookie, no analytics, no advertising, no telemetry, no error reporting service, no web font or content delivery network and no third-party script. The built page loads only its own files (a browser test checks every request during a full visit stays on the site). The footer's source and issue links are plain links the player may follow; the app itself never contacts them. Settings → "Your data in this browser" states this in the app.

**What is stored and how to delete it (TASK-8.6.5).** One IndexedDB database named `market-maker-academy` with four records: `progress` (lessons, answers, quiz and exam scores, skills), `runs` (the last 20 finished runs), `history` (run history, personal bests, achievements, daily streak) and `preferences` (motion and shortcut settings). The offline copy of the app is in caches named `mma-<version>` with one service worker. Nothing else: no cookies, no localStorage.
- **Everything at once:** Settings → "Delete all data in this browser" → "Yes, delete everything". It deletes the database, the `mma-` caches and the service worker registration, then reloads as a fresh start; if the browser refuses (for example another tab holds the database), it says so and does not reload.
- **Parts:** My progress → reset learning progress, delete one saved run, or "Delete all saved runs".
- **From the browser:** clear this site's data in the browser's privacy or site settings; a private window removes it when closed.
- Download a backup on My progress first to keep a copy.

**Content security policy (TASK-8.6.4).** The production build adds this meta tag (`config/csp.ts`): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`. No inline script or style element is used (React sets styles through the style object API, which the policy allows). A browser test visits lessons, plays and ends a session, opens the debrief, Settings and My progress, and finds no policy violation. A meta tag cannot set `frame-ancestors`, reporting or sandboxing; a host that can set headers should also send `Content-Security-Policy` with `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. GitHub Pages cannot set headers, so these are not in place there. The development server has no policy because hot reload injects inline scripts.

**Supply chain (TASK-8.6.3).** `package-lock.json` (lockfile version 3) is committed and pins every package to the public npm registry with a SHA-512 integrity hash; a test checks it matches `package.json`. `.npmrc` saves new dependencies at exact versions. Only React and React DOM ship to the browser; everything else is a development tool. `npm run audit:deps` fails on any known vulnerability of moderate severity or worse; on 2026-12-23 it reported 0 vulnerabilities. `.github/workflows/audit.yml` runs the same audit when the owner starts it (manual only, like deployment). Automatic dependency update pull requests (Dependabot) and private vulnerability reporting are repository settings left to the owner. How to report a vulnerability: [SECURITY.md](../SECURITY.md).

## Audit (TASK-8.6.1)

Reviewed 2026-12-23 against the shipped source; each line names the test that keeps it true.

| Area | Finding | Kept true by |
|---|---|---|
| Code from data | No `eval`, Function constructor, string timers or computed dynamic import anywhere in shipped code. JSON is parsed with `JSON.parse` and checked by validators; nothing in a file is executed. | `src/test/no-upload.test.ts` |
| HTML injection | No `dangerouslySetInnerHTML`, `innerHTML`, `insertAdjacentHTML` or `document.write`. Lesson markup is parsed into React elements with a fixed tag list (`src/content/markup.tsx`); scenario, run and backup text is rendered as text. | `no-upload.test.ts`, `src/features/academy/LessonView.test.tsx` |
| Run files, backups, scenario imports | Size caps (run file 4 MB, backup 8 MB), strict key lists, bounded integers and strings, version policy, engine replay before acceptance; fuzz tests with random and hostile input. | `src/features/runs/importHardening.test.ts`, `src/features/backup/backup.test.tsx`, `src/features/community/scenarioImport.test.ts` |
| Challenge codes and links | Only `#/` hash routes the app defines; codes are bounded, checksummed and parsed by a strict grammar; unknown routes show "Page not found". | `src/features/daily/challengeCode.test.ts`, `src/test/challenge-links.test.ts` |
| Outside links | Only the project's source and issue pages, each with `rel="noopener noreferrer"`; no `target="_blank"` without it. Share text links only to the source page and only when the player leaves that box ticked. | `no-upload.test.ts`, `src/features/share/share.test.tsx` |
| Network | No `fetch`, XHR, WebSocket, EventSource or beacon in shipped code; the service worker answers same-origin GET requests from its cache only; a full browser visit makes no off-site request. | `no-upload.test.ts`, `config/serviceWorker.test.ts`, `e2e/security.spec.ts` |
| Storage | Only the one IndexedDB database and the `mma-` caches; no cookies or localStorage. | `no-upload.test.ts`, `src/storage/eraseAll.test.ts`, `e2e/security.spec.ts` |
| Hidden information | Private informed-agent data stays out of every player view until the debrief reveal. | `src/test/reveal.test.ts`, `src/test/scenario-acceptance.test.ts` |

No issue needing a fix was found beyond what this task added (the policy, the delete-all control and the checks).

## Export and delete audit (TASK-8.8.6)

Reviewed 2026-12-23. Every kind of stored data can be taken away as a file and deleted from the browser, and every deletion asks first.

| Data | Take a copy | Delete | Confirmation | Tested by |
|---|---|---|---|---|
| Learning progress, quiz and exam scores, skills | My progress → "Export progress (JSON)"; also in the backup | My progress → "Reset progress" | Yes | `src/features/progress/ProgressScreen.test.tsx` |
| Saved runs (last 20) | "Download run …" per run, "Download all saved runs"; also in the backup | Delete per run, "Delete all saved runs" | Yes for all; one run is deleted at once with a notice | `src/features/runs/SavedRunsPanel.test.tsx`, `e2e/saved-runs.spec.ts` |
| Run history, personal bests, achievements, streak | In the backup | My progress → "Delete run history" | Yes | `src/features/history/HistoryPanel.test.tsx` |
| Everything above together | My progress → "Download a backup" (one file, restorable) | Settings → "Delete all data in this browser" (also removes settings and the offline copy) | Yes | `src/features/backup/backup.test.tsx`, `e2e/daily.spec.ts`, `src/features/settings/DataPanel.test.tsx`, `e2e/security.spec.ts` |
| Settings (motion, shortcuts) | Not exported; two choices, set again in a moment | Settings → "Delete all data in this browser" | Yes | `src/features/settings/DataPanel.test.tsx` |

Downloads are made in the browser from local data; nothing is uploaded. Finding: settings are the only stored data with no separate export, which is acceptable for two on-screen choices (noted, not a defect).

## Threat model
- **Malicious scenario JSON:** huge/unbounded values, injected HTML, JavaScript strings, extreme event counts. Mitigate with strict schema and resource budgets; never evaluate code from JSON.
- **Forged score links:** local results and URL query params can be edited. Never display them as verified global rankings.
- **Prototype content claims:** simulated risk/P&L is educational, not investment advice or real predictive backtest.
- **Supply chain:** lockfile, dependency review, no secrets, no third-party trackers by default.
- **Storage abuse:** bounded run data, quota error handling, reset control; do not silently upload local records.
- **UI injection:** escape lesson/scenario titles; use trusted Markdown renderer without raw HTML, sanitize any user-authored rich text.

## Security review checklist
- All imported files parsed under byte/event limits.
- URLs are validated; only safe internal hash routes for share codes.
- All numeric inputs validated as safe integers / bounded decimal display values.
- No `eval`/`new Function`, no arbitrary user JS, no external runtime secrets.
- Private/hypothetical information does not leak before debrief.
- Detailed error messages reveal no sensitive context.
- Published source and demo accurately describe no authentication/server trust.
