# Security, privacy and honesty by design

## Offline/local-first commitments
The v1 site requires no account, cookies for tracking, cloud user database, remote analytics, broker keys or external model service. All user progress and runs remain in-browser unless exported/shared by user action. Provide export and delete controls; document browser storage expiration/incognito limits.

**No server upload (TASK-6.6.5).** The app makes no network request with player data: there is no upload endpoint, no account and no sync. Learning progress and the last 20 finished runs are saved only in this browser's IndexedDB (or in memory for the tab when the browser refuses storage, for example in a private window, and the screen says so). Data leaves the device only when the player downloads a file or copies a share summary themselves. My progress offers per-run download and delete, "Download all saved runs", "Delete all saved runs" (with confirmation), and export and reset of learning progress. Browsers may clear site storage under pressure or in private windows; download a run to keep it.

**Sharing (TASK-7.5).** The debrief builds a summary text and an SVG summary image from the run's own local analytics. Defaults leave out the seed and trade details; a source link is included by default and can be unticked. Every summary ends with "Local, unverified personal result; not a ranking." Sharing uses the device's share sheet where the browser offers one, else copying (with the text selected for manual copying when the clipboard is blocked), or saving the image file. The footer links to the project's source and issue pages; following them is the reader's choice and the app never contacts them.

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
