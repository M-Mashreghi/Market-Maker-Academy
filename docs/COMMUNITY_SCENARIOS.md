# Community scenarios

Anyone can write a scenario file and share it; players import it on the **Scenarios** screen ("Community scenarios"). This page is the contract for those files (TASK-7.4).

## Start from the template
Download the template from the Scenarios screen, or copy [`content/templates/community-scenario.json`](../content/templates/community-scenario.json). It is a complete, valid scenario of schema version 2 (the same format as the shipped files in `content/scenarios/`, described in [SCENARIO_AUTHORING.md](./SCENARIO_AUTHORING.md)). Change the text and numbers, keep the structure.

Rules for community files, on top of the shipped scenario rules:
- `id` must not be a shipped scenario id (`S01` to `S10`); use `S90` to `S99`.
- `modeId` must not be a shipped mode id and uses lower-case letters only (it becomes part of run links such as `#/play/mymarket-3f9a0c2b`).
- `prerequisiteLessons` must name lessons that exist.

## Limits
| Limit | Community | Shipped |
|---|---|---|
| File size | 32 KB (UTF-8 bytes, checked before parsing) | not imported |
| Nesting depth | 6 levels | - |
| Session length | 300 seconds | 1,800 seconds |
| Agents in total | 20 | 25 |
| Activity | 120 per minute | 300 per minute |
| Volatility, any regime | 200 ticks | 10,000 ticks |
| Shocks | 8 | 8 |
Numbers with more than 15 significant digits are refused, because a JavaScript number would change them.

## Safety
- A scenario file is data only. It is read with `JSON.parse`; nothing in it is executed.
- No text may contain a link, script or markup: `://`, `www.`, `javascript:`, `data:`, `<` or `>` anywhere (keys included) refuses the file. Text is shown as plain text in any case, so a file cannot point players elsewhere or send anything anywhere.
- Every shipped validation rule applies, including the hidden-information rules: private shock headlines never appear in public text, and the review step counts hidden shocks without showing them.
- Before anything runs, the player sees a review: title, summary, goal and the main numbers, with a warning that the file was written by someone else. Only "Play this scenario" makes it playable.

## What happens after import
An imported scenario is playable in the current tab only; a reload forgets it. Its runs get the normal debrief and replay in that tab, but they are not saved, not added to the run history, and never count toward personal bests, achievements, streaks or the daily challenge.

## Contributing a scenario to the project
Open an issue or pull request with your file. A shipped scenario needs the full review in [SCENARIO_ACCEPTANCE.md](./SCENARIO_ACCEPTANCE.md) and the authoring skill's checks.
