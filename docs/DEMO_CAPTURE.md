# Screenshots and demo capture

TASK-9.3.2 and 9.3.5. Every image of the game in this repository must come from the real build at a known commit. No mockups, edited numbers or staged results.

## Screenshots

`e2e/capture.spec.ts` plays a seeded Classic session (`#/play/classic-00010f10ffab`) in the built app and writes `docs/media/home.png`, `desk.png` (after six rounds, tips hidden), `debrief.png` and `lesson.png` at 1280 x 800:

```sh
MMA_CAPTURE=1 npx playwright test e2e/capture.spec.ts --project=chromium
```

Refresh them whenever the screens they show change, and commit them with that change. The seed is fixed, so the market and fills are the same on every run of the same commit.

## Demo GIF

`docs/media/demo.gif` (TASK-9.6.2) is recorded from the built app by `e2e/demo-video.spec.ts`: Classic, seed `00010f10ffab`, quote 9998 / 10002, four rounds, end, debrief. The pauses only give the viewer time to read; every number is the engine's. To remake it:

```sh
MMA_CAPTURE=1 npx playwright test e2e/demo-video.spec.ts --project=chromium
ffmpeg -ss 0.8 -i test-results/<test folder>/video.webm -vf "fps=6,scale=700:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" docs/media/demo.gif
```

The 2026-12-26 recording is 13 seconds and 1.1 MB, and ends on a $0.53 loss.

## Demo GIF checklist (quote, fill, score)

The 15-second GIF for the README and the launch (TASK-9.6.2) shows one honest loop. Before recording:

- [ ] Build from a clean checkout of the commit being released (`npm ci`, `npm run build`, `npm run preview`), or use the live site.
- [ ] Fresh browser profile at 1280 x 800, 100% zoom, light theme, no extensions or bookmarks bar visible, tips hidden.
- [ ] Use a pinned seed and write it in the GIF's caption, so anyone can replay the same market.

Shots, in order:

1. The desk at 0:00 with the empty book visible (1 s).
2. Type a bid and an ask around the midpoint, press **Submit quote**; the orders appear in Market depth (3 s).
3. **Play one round** until a fill arrives; hold on "Your latest fills" and the account change (4 s).
4. Quote the other side, play to a second fill or to the end (3 s).
5. **See your debrief**: the profit or loss, spread earned versus units held, and "One thing to work on" (4 s).

Rules:

- [ ] Do not cut away a losing result or pick a seed only because it profits; show whatever the played seed gives.
- [ ] No overlay text that claims returns, accuracy or realism. A caption may say "synthetic market, no real money".
- [ ] Keep it under 2 MB (for example 12 fps, 1000 px wide) and add alt text describing the loop.
- [ ] Record the commit, seed and tool used in the commit message that adds the GIF.
