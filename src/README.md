# Source layout and dependency direction

| Folder | Purpose | May import |
|---|---|---|
| `core/` | Pure deterministic TypeScript market core: types, order book, engine, portfolio, risk. | `core/` only |
| `app/` | Composition root, routing and the `GameAdapter` that owns engine state. | `core/`, `features/`, `shared/`, `content/` |
| `features/` | Screens and controllers (play, learn, exams, replay, challenge, stats). | `app/` adapter types, `shared/`, `content/`, `core/types` |
| `content/` | Versioned lesson, scenario and question data. | `core/types` |
| `shared/` | Accessible UI components, storage adapter, validation helpers. | `core/types` |
| `styles/` | Global tokens and base styles. | nothing |
| `test/` | Test-only helpers. Never imported by shipped code. | anything |

`core/` must never import React, the DOM, storage, network, `Date.now`, `Math.random` or timers.
This is enforced by ESLint (`eslint.config.js`) and by `src/test/core-boundary.test.ts`.
Empty folders are created by the task that first needs them.
