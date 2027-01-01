# The Job

A heist game for iPhone in landscape: five small games, one crew, one save. three.js, TypeScript, no physics engine, all assets made in code. The brief is `prompt.md`; status and next step are in `docs/PROGRESS.md`; the look is in `docs/STYLE.md`.

## Commands
- `npm run dev` – dev server at http://localhost:4316/job/ (exposes `window.__game`)
- `npm run check` – types, unit tests, production build. Must pass before every push to `main`.
- `scripts/push.sh` – push `main`, wait for the deploy and say whether the live site is serving it. Use this, not `git push`: GitHub's machine is slower than yours and can fail where you pass.
- `npm run e2e` – Playwright in WebKit at 874x402, against a test build on port 4317. `-- -g name` for one test.
- `node scripts/shot.mjs <name> --go <place> [--steps 120] [--eval "js using g"] [--sheet 12x5]` – picture or frame-by-frame contact sheet into `shots/` (dev server must be running; `--url` for another port). `g` is `window.__game`.
- `node scripts/sheet.mjs out.png 2 a.png b.png` – tile pictures.

## Architecture
- `src/core/` shell, loop, save, input, feel, stage (renderer and post), rng, timeline, tuning. `src/kit/` the style kit. `src/characters/` rig, clips, crew, hats, `Actor`. `src/audio/` synth, sounds, music, voices. `src/ui/` DOM interface. `src/links/` the help registry. `src/hideout/`, `src/finale/`, `src/results/`, `src/games/<id>/`.
- Ids: `muscle safecracker lookout insideman driver` name both the crew member and their game.
- Every place implements `GameModule` (`src/core/types.ts`): `mount(ctx) update(dt) always?(dt) pause? resume? unmount() debug?`. Default export is a factory. `update` is a fixed 1/60 s and is skipped during a hit freeze; `always` is not.
- A game gets everything from `ctx`: `scene camera input feel audio ui links tuning save rng finish() goTo() progress()`. It never touches the renderer, `localStorage`, `window` listeners or `Math.random`.

## Rules
- Games never import each other. They import from `core kit characters audio ui links` only. Help is read through `ctx.links.active`; the shell grants it.
- Game rules live in files with no three.js or DOM import (`sim.ts` or similar) and have unit tests, including a bot that plays to win.
- Use the kit: `Scenery` + `LightRig` for places, `toyMaterial()` + `part()` for things that move, `Fx` for bits, `Feel` for impact, `Actor` for people, `P`/`ACCENT` for colour. No new materials, lights, fonts or palettes in a game without a note in STYLE.md.
- Repeated geometry is merged or instanced. Scene budget at the worst view: 150 draw calls, 350k triangles including shadows.
- Everything a scene adds to `ctx.scene` is freed by the shell. Dispose `Actor`s, loops (`audio.loop`) and anything kept outside the scene in `unmount`.
- Spoken lines are 12 words or fewer, with at least 4 variants for anything heard often. A unit test enforces the length. Crew have job titles, never names.
- Layout must work at 874x402 and 874x340 (iOS reports the shorter height after a landscape launch, WebKit bug 336512), and keep controls inside the `--l --r --t --b` safe-area variables. Touch targets are at least 44 px. Thumbs cover the bottom corners.
- Sound follows the phone's silent switch. Do not change `audioSession` from `ambient`.
- No attribution comments of any kind, in code or commits. Small commits. Keep `main` playable.
- Anything found that is out of scope goes in `docs/wishlist.md`.
