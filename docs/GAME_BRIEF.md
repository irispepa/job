# Brief for whoever builds a game

Read, in order: `CLAUDE.md`, `docs/STYLE.md`, `prompt.md` sections 1, 2, 5, 7, 8, 9 and your own game in section 4. Then skim `src/core/types.ts`, `src/links/links.ts`, `src/kit/*.ts`, `src/characters/actor.ts`, `src/ui/ui.ts`, `src/core/{input,feel,timeline,math}.ts`, and `src/games/muscle/lobby.ts` as the worked example of a lit room.

**Your patch.** Edit only `src/games/<id>/**`, `tests/unit/<id>*.test.ts`, `tests/e2e/<id>.spec.ts`. If the kit or core lacks something you need, work around it inside your folder and list it in your final report; do not edit shared files. Exception: a clear bug in shared code may be fixed in its own small commit, and reported.

**Shape of the work**
1. Rules first: a pure `sim.ts` (no three.js, no DOM) with a seeded rng, fixed 1/60 step, and a bot that plays like a thumb (limited reaction time and accuracy). Unit tests: bot wins without help, wins with help, and can lose. Report win rate over 50 seeds both ways. Target for the clumsy bot: about 50 to 75% without help, higher with it. A first-time player should win within about three tries.
2. Playable start to finish on screen: first prompt, play, win, lose with its own gag, `ctx.finish`.
3. The help link: the obstacle, `ui.say` from the helper, `ui.help(link)`, the long way, and the version with help visibly and physically different. The game must be winnable without it. Only show the help card when the player can safely read it (pause the danger or pick a calm spot).
4. The one big moment from section 9, built with the impact recipe and checked on a frame-by-frame contact sheet (`--sheet 16x2`).
5. At least two critique rounds: take pictures, open them, list the ten worst things, fix causes.

**Also required**
- Show `new Actor(id, ctx.save.data.worn[id])` in the player's chosen outfit wherever the character appears.
- `ctx.tuning` values that apply to you are read every frame.
- `debug` hooks: `state()`, `win()`, `lose()`, `auto(on)` (the bot plays the real game through its real controls or sim), and jumps to key moments, including the help obstacle.
- Tutorial is a few `ui.prompt`s during play. No walls of text. Once learned, they go away (`save.hasSeen/markSeen`).
- Result: `finish({ won, cash, headline, quip, stats, stars })`. About $150 to $300 for a win, $30 to $80 for a loss. Headline six words or fewer; several variants.
- Jokes: at least 20 short lines across the game, 12 words or fewer, exported from `lines.ts`, with a unit test on length. Written for the character. Specific beats zany.
- Losing leads with a 2 to 4 second in-game gag before the result screen.
- Retry must be quick: loading under 2 seconds after the first visit.

**Practicalities.** You are in your own git worktree. Run `ln -s /Users/irispepa/Projects/the-job/node_modules node_modules` first. Start your own dev server on the port you are given (`npx vite --port <port> --strictPort`, in the background) and pass `--url http://localhost:<port>/job/` to `scripts/shot.mjs`. Run browser tests with `E2E_PORT=<port+100>`. Commit small and often to your branch; do not push, and do not touch `main`. No attribution lines in commits. Before finishing: `npm run check` passes, your e2e test passes, everything is committed, your dev server is stopped.

**Final report, under 250 words:** branch name, what works, win rates, worst-view draw calls and triangles, what is weak, shared-code requests. No play-by-play.
