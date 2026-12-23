# Offline use, caching and storage fallbacks

Contract for TASK-8.4. Code: `config/serviceWorker.ts` (generator and Vite plugin), `src/app/offline.ts` and `OfflineNotice.tsx` (registration and messages), `public/manifest.webmanifest` and `public/icon.svg`. Tests: `config/serviceWorker.test.ts`, `src/app/offline.test.tsx`, `e2e/offline.spec.ts`.

## What is cached

`npm run build` writes `dist/sw.js`. Its precache lists the page (`./`), every file the build emits except source maps (the hashed script holds all built-in lessons, questions, exams and the ten scenarios), the manifest and the icon. The worker answers only same-origin `GET` requests: navigations get the cached page (all routes are hash routes, so one page serves them all), other files come from the cache, and anything missing falls through to the network. It never handles `POST`, never caches other sites and never sends data. In development (`npm run dev`) and in unit tests nothing is registered.

## Versioning and invalidation

- The cache is named `mma-<version>`, where the version is the first 16 hex digits of a SHA-256 over every precached file's name and content. Any change to any shipped file gives a new version; an unchanged build gives the same one.
- A new deployment's worker installs into its own cache and then waits. The page shows "A new version of Market Maker Academy is ready" with **Reload to update** (and says a running session ends while finished runs and progress are kept). Pressing it tells the waiting worker to take over; the page reloads once.
- When the new worker activates it deletes every older `mma-` cache and nothing else, so stale files cannot be mixed with new ones: a page is always served entirely from one version.
- Saved progress, runs, history and preferences live in IndexedDB, not in the cache, and survive updates. Their own schema versions and migrations are in DATA_CONTRACTS.md.
- To force a clean start, a player can clear this site's data in the browser; the backup file on My progress keeps their records.

## Messages

| Situation | Message |
|---|---|
| First visit, saving finished | "Ready to work offline: the app is saved in this browser." (once) |
| Offline, app saved | "You are offline. Everything here still works: lessons, quizzes, exams and all built-in scenarios run in this browser." |
| Offline before the first save finished | Says what is open keeps working and that reloading needs a connection until it says it is ready. |
| Browser without service workers, offline | Says what is open keeps working and reloading needs a connection. |
| Update waiting | "A new version ... is ready" with Reload to update. |

The messages share one polite status region at the start of the page footer. It is there rather than above the content so that a message appearing never shifts the controls a player is about to press (a test caught a click landing on the wrong place when it sat at the top).

## When storage is denied

- **Service worker refused or unavailable** (some private windows, old browsers, `file://`): the app runs normally online; offline it keeps working only while the tab stays open. The page says so when the connection drops.
- **IndexedDB refused or full**: every store (progress, runs, history, preferences) falls back to memory for this tab and says so on My progress ("your progress lasts only until this tab closes"); a quota error while saving runs keeps the newest half and reports it (DATA_CONTRACTS.md). Nothing is lost silently, and the download and backup buttons still work.
- **Clock or network checks**: there are none. Offline play is the same game as online, because the engine needs no server.
