# Replay, share codes and provenance contract

## Requirements
Every replayable run needs a manifest: `schemaVersion`, `engineVersion`, `scenarioId`, `scenarioVersion`, `seed`, `actionLog`, `initialStateDigest`, `finalEventDigest`, `finalResultDigest`. Canonical serialization must sort keys and represent amounts in exact integer units. Hashing is for corruption detection and local equivalence, **not tamper-proof proof of score**.

Status (TASK-6.1): Watch and Recompute are combined in the replay screen (`#/replay/<runId>`): the record is re-simulated with `replayTimeline` and refused unless the digests match, then the viewer scrubs, steps, plays at 1x to 8x and jumps between fills using frames captured every second of virtual time and after every action (the snapshot checkpoints). Branch is not built.

## Three replay modes
1. **Watch:** render stored immutable event stream with pause/step/scrub; does not change authoritative market state.
2. **Recompute:** regenerate scenario, replay normalized actions and compare final digest; abort on version mismatch or canonicalization differences.
3. **Branch (advanced):** fork action sequence at a virtual timestamp, keep same exogenous tape and engine version, then compare different outcomes with the caveat that fills/book are endogenous.

## Sensitive and hidden state
A challenge share code contains scenario identifier, version and seed, not hidden fair values or secret event tape. A full result export may contain post-game revealed hidden state only when the scenario explicitly permits it. Never expose hidden signals to live player display, browser route search params or pre-game accessible text.

## Safe imports
- Only parse data, never run imported JavaScript.
- Limit file size (4 MiB per file, 2 MiB per record), action count (50,000), nesting depth (8), string lengths and ids (TASK-6.7; details in DATA_CONTRACTS.md "Run file versions and import hardening").
- Reject unknown schema major versions; migrate documented minor versions only with tested migrations.
- Recompute imported totals from authoritative events; do not trust user-provided score/cash fields.
- Display clear invalid/rejected status; delete corrupted temporary state safely.
- Status (TASK-6.6): run files are checked for size (4 MiB per file, 2 MiB per record), JSON, format and version, fields, checksum and then replayed; the format is in DATA_CONTRACTS.md "Saved runs and run files".

## URL and offline constraints
Share codes may be versioned base64url-encoded small JSON with checksum and bounded length, no PII and no private learning progress. Status (TASK-7.2): a challenge code is `c1_<modeId>_<scenarioVersion>_<seed>_<check>` with `check` the first 6 hex digits of SHA-256 of the text before it; mode 1-12 letters, version 1-9999, seed 8-32 lower-case letters or digits, at most 60 characters. The link is `<page address>#/challenge/<code>`, so it opens on any static host (GitHub Pages included) through the hash router. Decoding never throws; a wrong check, unknown version or unknown scenario is refused with the reason, and a different scenario version is played with a warning that results are not comparable. A challenge code names a market only: it carries no score, name or progress, and the challenge screen says so. Daily game selection derives from UTC date *at app boundary* plus pinned game version and challenge salt; core never queries device time. Offline app may have inaccurate system time; label as local-device UTC day and avoid claiming global fairness.

## Provenance disclosures
- “Local, unverified personal best” for personal results.
- “Community-shared result; not independently verified” for imported score cards.
- “Benchmark comparison uses the same exogenous scenario seed; fills may differ by strategy.”

Status (TASK-6.5): the debrief compares the run with no action and two reference bots on the same seed and end time (with the benchmark disclosure above), compares two finished runs only when scenario id, scenario version and engine version match (otherwise it names the difference), and offers a plain-text summary that is copied, never uploaded. The summary leaves out the seed and trade details unless the player ticks them and always ends with "Local, unverified personal result; not a ranking."
