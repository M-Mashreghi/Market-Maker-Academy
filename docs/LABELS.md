# Issue and pull request labels

TASK-9.4.2. The issue templates apply `bug` or `idea` and `needs triage` automatically. A maintainer adds the rest. Creating these labels on GitHub is a repository setting the maintainer does once (Issues → Labels); nothing here creates them.

| Label | Color | Meaning |
|---|---|---|
| `bug` | `d73a4a` | Something does not work as described. Needs steps, browser, and a run link or file when a session is involved. |
| `idea` | `a2eeef` | A suggestion for a feature, scenario, lesson or wording. |
| `needs triage` | `ededed` | New; not yet reviewed by a maintainer. Removed once the issue has a type and area. |
| `good first issue` | `7057ff` | Small, self-contained, with the files to touch and a test that proves it done. No engine rule changes. |
| `help wanted` | `008672` | Welcome from anyone; the maintainer will not get to it soon. |
| `area: engine` | `5319e7` | `src/core`: order book, agents, risk, replay. Changes may move golden digests and need extra review. |
| `area: content` | `0e8a16` | Lessons, questions, scenarios and glossary under `content/`. |
| `area: ui` | `1d76db` | Screens, layout, charts and copy in `src/app` and `src/features`. |
| `area: accessibility` | `fbca04` | Keyboard, screen reader, contrast, motion or touch problems. Treated as bugs, not polish. |
| `area: docs` | `c5def5` | Documentation only. |
| `area: tooling` | `bfdadc` | Tests, CI, build and scripts. |
| `breaking` | `b60205` | Changes a file format, run link or saved data shape; needs a version bump (docs/VERSIONING.md). |
| `needs design decision` | `e99695` | Goes beyond the project's limits (server, tracking, live data, multiplayer, translations); needs an ADR first. |
| `security` | `ee0701` | A hardening task with no exploit details. Vulnerabilities themselves are reported privately (SECURITY.md). |
| `wontfix` | `ffffff` | Out of scope, with the reason given in a comment. |
| `duplicate` | `cfd3d7` | Already tracked; the comment links the original. |

Every issue should end with one type (`bug` or `idea`) and at least one `area:` label. A `good first issue` must say which files change and which test shows it works.
