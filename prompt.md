# The Job (working title)

Build a wacky 3D heist game for the iPhone: five small games, one crew, one shared save. Made with three.js, hosted on GitHub Pages, played from the Home Screen like an app.

You are the orchestrator. Work autonomously from start to finish. I will not test anything until you say it is done, so "done" has to mean section 1.

**Setup**
- Repo: https://github.com/irispepa/job.git. It is empty, and this session is signed in.
- GitHub Pages can't be switched on until a branch exists. Push a first commit to `main` with the deploy workflow, then enable Pages with GitHub Actions as the source (try `gh api -X POST repos/irispepa/job/pages -f build_type=workflow`). If you don't have permission, tell me exactly what to click, and keep working while you wait.
- No Blender. All models, textures, animation and sound are made in code.

Before you start, send me one message with anything else you need. If you need nothing, start. After that, don't stop to ask again unless something costs money, can't be undone, or blocks all remaining work.

## 1. Definition of done

On my iPhone, in landscape, from a fresh save, I can:

1. Open the game from the Home Screen and land in **the hideout**, the place between the games.
2. Play each of the five games to a real ending: a win, a result screen and a reward.
3. Lose in each game, find it funny, and retry in one tap.
4. See clearly, inside each game, when another crew member could help, and go there in one tap.
5. Come back with that help and notice the difference.
6. Win all five, start **the Final Job**, open the safe, and get a ridiculous Happy New Year party.

It should feel like one game about a heist the whole way through.

## 2. Tone

Zany, loud and confident. Team Fortress 2 is the reference for how seriously this takes itself, which is not at all. Don't copy its characters, classes, lines, art or music. Everything here is original.

- Comedy comes from character, animation and timing. Push silhouettes, squash, anticipation and overreaction.
- Lines are 12 words or fewer. At least 4 variants for anything heard often. Never explain a joke.
- Voices are generated gibberish with a distinct sound per character, plus subtitles.
- Losing always gets its own gag.

**The target:** Glaze Tower, home of doughnut billionaire Barnaby Glaze and his very courteous security robots.

**Running gag:** nobody on the crew agrees what they are stealing. Each is certain, and each is wrong.

**The crew** have no names. Everyone, including themselves, uses their job title.

| Role | Who they are |
|---|---|
| **The Muscle** | A retired dinner lady. Extremely polite to robots before flattening them. |
| **The Safecracker** | The loudest person alive. |
| **The Lookout** | Has never once looked out. |
| **The Inside Man** | Undercover in Glaze's kitchen. Has forgotten, and wants the promotion. |
| **The Driver** | Failed the driving test eleven times. Disputes nine. |

## 3. The hideout

A small 3D room: the crew lounging about, the getaway van, a wall of outfits, and a big safe in the corner that nobody will discuss.

- Tap a crew member to play their game. They idle, bicker and react to recent results.
- **The Plan** is a corkboard with red string. It shows the five jobs, which are done, which favors are available, and who helps whom. This is the progress screen.
- There is always one obvious suggestion for what to do next.
- Each win gives one digit of the safe combination, shown on the board. All five read **1-2-0-2-7**, for 1/2027.
- Also reachable here: outfits, settings (sound, music, look sensitivity, reset save).

## 4. The five games

One difficulty, leaning easy: a first-time player should win each game within about three tries. A tutorial is a few prompts during play, never a wall of text.

### The Muscle (first-person shooter)
A full 3D raid on Glaze Tower: lobby, offices, turret room, and a mini-boss at the end.
- Left thumb moves, right thumb looks. Auto-fire when a target is under the reticle and in range. Aim slows near targets.
- 1 mission of about 5 minutes, 3 robot types built from one kit of parts, 2 silly weapons.
- This is the visual showpiece. Real rooms with depth, lighting, props and things that break.
- **Win:** flatten the boss. **Lose:** the robots escort the Muscle out and ask for a customer service rating.

### The Safecracker (puzzle)
Steer a laser through a 3D safe mechanism with mirrors and splitters, and light every lock.
- Tap to rotate, drag to place, unlimited undo.
- 8 puzzles of 1 to 3 minutes. A solver proves each is solvable without help.
- **Win:** the safe opens and the Safecracker celebrates at full volume. **Lose:** there is no fail state, only an alarm if the beam hits a sensor, and the Safecracker apologizing loudly.

### The Lookout (creature collecting)
The Lookout should be watching the cameras, and is instead playing **Lil' Wretches** on a phone. The creatures exist only inside that game, but everyone in the city plays it, and beating someone means they owe you a favor.
- 2D pixel art on the Lookout's phone screen, framed by the van around it. Alarming things sometimes happen on the monitors behind. The Lookout does not notice.
- Walk a small map, meet wretches, weaken them, catch them, build a team of 3, level up. Turn-based battles with 3 types in a rock-paper-scissors triangle.
- 8 original wretches, 1 area, 1 bonus area, 3 rival players, the last being Glaze's health inspector.
- **Win:** beat the inspector. **Lose:** your wretches quit and leave a review.

### The Inside Man (cooking rush)
Run Glaze's executive kitchen without blowing your cover.
- Tap and drag between stations in a 3D kitchen with a fixed camera. Take orders, cook, plate, serve.
- 3 shifts of about 2 minutes, 4 recipes. Three health violations end a shift.
- **Win:** survive the final shift and get promoted. **Lose:** a violation montage.

### The Driver (arcade getaway)
Get the van away from Glaze's security through a low-poly city.
- Slide a thumb to steer, hold to drift. Acceleration is automatic.
- 2 chases of about 90 seconds, with traffic, obstacles and plenty to knock over.
- **Win:** lose the pursuers. **Lose:** an increasingly unreasonable crash, scored by judges.

## 5. How the crew helps each other

Every game can be won with no help. Help opens an easier or faster way, or a bonus.

| From → To | The obstacle and the long way | What the help does |
|---|---|---|
| Muscle → Safecracker | The hardest puzzles use only the mirrors given | A robot's shiny faceplate becomes one spare mirror |
| Safecracker → Driver | A shut garage gate forces a long detour | A garage remote from the safe opens the shortcut |
| Driver → Lookout | "No signal" blocks a bonus area of the map | The van is now parked near better Wi-Fi, so the area loads |
| Lookout → Inside Man | Three violations and you're out | The inspector owes the Lookout a favor, and ignores one |
| Inside Man → Muscle | The turret room is a hard fight | The turret operator ate the Inside Man's enormous lasagna and is asleep |

**Signposting, which matters a lot:**
- At the obstacle, the relevant crew member comes on the radio with their portrait: "That gate's the Safecracker's department. Wait for that, or go the long way."
- Show who helps, what it changes, and a button that goes straight to that game. Winning there offers a button straight back.
- When help is active, make it obvious and physical in the scene, never just a number. The snoring turret operator is visible.
- The Plan board shows all five links from the start.

## 6. The Final Job

Unlocks when all five games are won.

1. The crew gathers at the big safe. Each states, with confidence, what is inside.
2. The player turns the dial with a thumb to enter 1-2-0-2-7. Each crew member "helps" with their own digit, in their own way.
3. Spin the wheel, and the door swings open.
4. Inside is a **Happy New Year 2027 party**: fireworks, confetti, music, a big HAPPY NEW YEAR, and the crew dancing in whatever outfits the player gave them. Tapping the screen sets off more fireworks.
5. Show a short summary of the heist, then return to the hideout, now permanently decorated.

This is the payoff for the whole game, so it gets real polish. Aim for 2 to 3 minutes.

## 7. Characters and outfits

Build characters for outfit swapping from the start:

- Build them like articulated toys: chunky rounded parts attached to bones, with visible joints. This suits the comedy, avoids bad skin deformation, and makes swapping outfits simple. Avoid realistic hands and faces, which look poor when made in code. Use mitts, big simple features and strong shapes.
- One shared skeleton with the same bone names for all five, with different proportions per character. Animations are shared, plus one or two signature moves each.
- **Head:** its own mesh, always visible.
- **Body:** each outfit is a complete set of body parts that replaces the previous set. Never layer clothes over a hidden body. Outfits are made per character.
- **Hats, glasses and props:** rigid meshes attached to named bones, with a small offset per character, so every item fits everyone.
- In the FPS, the outfit sets the visible sleeves and gloves. Full outfits appear in the hideout, the kitchen, results screens and the Final Job.
- Content: one default and one alternative outfit per character, and 8 shared hats or accessories.
- Every game pays **cash**, which buys outfits and nothing else.

## 8. Technical

- TypeScript (strict), Vite, current stable three.js with `WebGLRenderer`, Vitest, Playwright. Check current docs rather than relying on memory.
- No physics engine. Use simple collision code. Ask in your opening message if you think you need any other runtime dependency.
- **Landscape only.** In portrait, pause and show a funny "turn your phone" screen that mentions rotation lock.
- Phone size only. Design and test for one current iPhone in landscape, respecting the notch and home indicator. No tablet or desktop layouts.
- Home Screen install: manifest, icon, standalone display, no browser bars. No service worker or offline mode.
- Prevent scrolling, zooming, text selection and callouts. Start audio on the first tap, and recover it after an interruption. Pause when the app is hidden.
- One renderer and one canvas. Each game lives in `src/games/<id>/`, behind one shared interface (mount, update, pause, resume, unmount), loads on demand, and frees its memory on exit.
- Games never import each other. All help goes through one typed registry in `src/links/`.
- Game logic is separate from rendering, so tests can run it without graphics.
- Save locally after every result, with a version number.
- GitHub Pages: static files under `/job/`, deployed by GitHub Actions from `main` when checks pass.
- Targets on a current iPhone: 60 fps, pixel ratio capped at 2, hideout usable within about 4 seconds, no crash after 20 minutes of switching games.
- Sound effects and music are made in code with Web Audio.
- 3D assets are generated in code when a game loads: shaped and bevelled geometry, procedural textures drawn to canvas or in shaders, baked-looking shading. Fall back to CC0 only if something looks bad after several attempts, and list it in `CREDITS.md`.
- Total download under 2 MB compressed. Don't squeeze further at the cost of looks or readable code.

**Hidden tuning menu:** tap the hideout title five times. It needs live sliders for look sensitivity, aim slowdown, move speed, enemy health, steering, drift, van speed, kitchen timers and catch rates, plus buttons to win any game, grant any favor, add cash, jump to the Final Job, and copy the current values. You can't judge how touch controls feel, so this is how I'll fix them.

## 9. How to make it look and feel good

**Set the style before building the games.** Write `docs/STYLE.md` and a shared kit in code: palette, materials, procedural textures, lighting setup, UI, outlines and effects. Every game uses the kit. Nobody invents their own materials or lighting.

**Light first.** Build one FPS room and get its light, shadow, haze and scale right before building the rest of the tower. Most of the quality comes from here.

**One moment per game.** Each game has one action that must feel fantastic. Polish it before adding anything else:
- Muscle: flattening a robot
- Safecracker: the last lock clicking open
- Lookout: the catch
- Inside Man: slamming down a perfect plate
- Driver: drifting through a doughnut stand
- Final Job: the safe door swinging open

**Recipe for impact:** a wind-up, a response within 2 frames of the input, a freeze of 3 to 6 frames on the hit, a camera kick that settles, the target reacting away from the hit, and something left behind (dents, crumbs, sparks). Save the biggest effects for these moments only.

**Check motion, not just stills.** Step the game frame by frame through each key moment, put the frames on one contact sheet, look at it, and write down what happens when. Fix dead frames and late reactions.

**Critique loop.** For every game and the hideout: take screenshots at phone size, open them, list the 10 worst things, fix them, and repeat for at least 4 rounds. Fix causes, and check a critique is true before acting on it.

**Sound in layers.** Build each important sound from a click, a body and a low end, plus a little room. At least 4 variations of anything frequent. Start the sound on the frame of the hit.

**Make it testable.** Fixed 60 steps per second, seeded randomness, and the game exposed on `window.__game` in test builds so a bot can jump to any moment.

**Ask for numbers.** Never accept "fixed". Count it: overlaps per run, worst frame time, win rate over 50 bot games, draw calls per scene.

**Keep it fast.** Instance or merge repeated geometry, compile shaders on the loading screen, and judge performance by the worst frames, not the average.

## 10. How to run the work

1. **Foundation, by you alone.** Repo, deploy, app shell, game interface, save, links, shared UI style, character rig with one outfit swap, radio call-outs, tuning menu, the shared style kit with one finished FPS room as proof, and a stub for each game. Merge it to `main` before anyone else starts, because new sessions and worktrees branch from there. Write `CLAUDE.md` with commands and architecture rules.
2. **Rough pass.** Give each game to its own session or subagent, on its own branch or worktree, editing only its own folder. Brief each one with sections 1, 2, 5, 7, 8 and 9 plus its own game. All five must be playable from start to finish, however ugly. Run at most two at once, because they all share my usage limit.
3. **Integrate.** Merge, connect all five links, and play the whole path from fresh save to party.
4. **Finish pass.** Art, animation, sound, jokes, outfits, results, the hideout and the Final Job. Spend the most on the FPS environment, the characters and the party. Do this in sequence, with one owner at a time for anything shared (lighting, materials, characters, UI). Parallel agents polishing the same look undo each other's work.
5. **Review.** Have a fresh session that hasn't seen the work try to break it against section 1, and judge whether it looks good and is funny. Fix what it finds, then repeat once.

Keep `docs/PROGRESS.md` current with status, decisions and next step. If usage limits stop the run, a new session must be able to continue from that file alone. Commit small, and keep `main` playable and deployed throughout.

If something fails after a few honest attempts, simplify it, log it and move on. Cut extras before polish. Never cut anything in section 1.

## 11. Checks before you call it done

- A scripted player finishes each game with no help, and again with help.
- A scripted player goes from fresh save to party, including a reload halfway through.
- Each of the five links is signposted, granted, visible in the scene, and survives a reload.
- All 8 puzzles are proven solvable.
- Playwright in WebKit, at the iPhone landscape size, opens every screen with no console errors.
- You have looked at screenshots of every screen and every outfit, and fixed what looked wrong.

Playwright is not a real iPhone. Say what you checked and how, and don't claim it was tested on a phone.

## 12. When you're done

Send me the live URL, what to play first, what you cut or simplified, known problems, and the five things you most want me to judge by hand.

## Not now

Portrait, tablets, difficulty levels, offline play, save export, creature evolution, human enemies, online features, more missions, and a second set of links.
