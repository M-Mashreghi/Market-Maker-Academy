# Daily challenge: derivation, versioning and limits

This page is the contract for the daily challenge (TASK-7.1, 7.6). Code: `src/features/daily/daily.ts` and `challengeCode.ts`. Tests: `daily.test.ts`, `src/test/daily-timezones.test.ts`, `src/test/challenge-links.test.ts`.

## Derivation (7.6.1)

For a UTC calendar day `D` written `YYYY-MM-DD`:

1. `H` = lowercase hex SHA-256 of the UTF-8 text `mma-daily/v1/D`.
2. Scenario: `DAILY_CATALOG.modes[parseInt(H[6..14], 16) mod 10]`.
3. Seed: `d` + `YYYYMMDD` + `H[0..6]` (15 characters).
4. Challenge id: `daily-v1-D`; run id: `<mode>-<seed>`.

It opens at 00:00:00.000 UTC on `D` and closes at 00:00:00.000 UTC the next day. Days from 2026-01-01 to 2099-12-31 are valid; others are refused with a message. The derivation uses no server, account or random number: every device computes the same challenge from the date alone.

## Versioning

- `v1` in the hash input and the id names the derivation and the catalog. The catalog pins each scenario's version (storm v2, informed v3, classic v2, the rest v1).
- A shipped scenario version change fails a test until the catalog is versioned. A new catalog is `v2`: a new hash prefix (`mma-daily/v2/`) and new ids from a stated start day, so `v1` days keep their challenges and stay replayable.
- Changing the engine in a way that changes results is an engine version change (see REPLAY_PROTOCOL.md); pinned golden digests catch it.

## Time zones and midnight (7.6.2)

The day is the device clock's UTC date, never its local date. Players in Kiritimati (UTC+14) and Pago Pago (UTC-11) get the same challenge at the same instant even when their local dates differ by two days. The switch happens exactly at 00:00:00.000 UTC. Tests run the derivation under seven time zones, including half-hour and 45-minute offsets and daylight-saving changeovers, plus leap days.

## Links across rebuilds (7.6.3)

Challenge links carry `c1_<mode>_<scenario version>_<seed>_<check>`, not a build hash or file path. `src/test/challenge-links.json` pins links made by an earlier build (daily days from 2026 to 2099 and one free-play link per mode); every later build must open each one as the same run with the same daily day. Entries are only ever added.

## Self-reported results (7.6.4)

Everything about a result is local and self-reported. Exported run files (format 1.1) and backups carry a `note` saying so. Run files contain only the seed and actions; importing recomputes the result by replay. Backups also contain progress and history summaries, which cannot be replayed and are not verified by anyone. There is no leaderboard, global rank or verified score.

## Clock changes and offline use (7.6.5)

- The app reads the device clock only to pick today's challenge and to date history entries. Setting the clock forward shows a future day's challenge early; setting it back shows an old one. That changes nothing for anyone else, because there is no shared ranking to game: the challenge for any day can be computed and played at any time, and past days are offered on purpose.
- A daily streak counts the UTC days on which a run of that day's challenge was finished, as the device clock saw them. It is a personal record and can be faked by changing the clock; it is labelled local and unverified.
- Offline, the daily challenge works exactly as online once the app is loaded, since nothing is fetched. A device with a wrong clock shows the challenge for the day its clock says.
- Browsers can clear site storage (private windows, storage pressure, the player clearing data). The backup file on My progress is the recovery path.

## Recovery without an account and replay controls (7.6.6)

- **Backup:** My progress → "Back up or restore all your data" downloads one file with learning progress, run history and saved runs. Restoring checks size, structure and versions, replays every saved run against its digests and asks before replacing anything.
- **Replay:** each finished daily run in the Daily history table links to its Debrief, its Replay and Play again; any past day can be opened and played from the day picker.
