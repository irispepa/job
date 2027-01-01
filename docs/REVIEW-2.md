# Review, round 2

A second outside look, at `5270b08`, by someone who had not seen the project. I looked first and read `docs/REVIEW.md` afterwards. Nothing in `src/` was changed.

**How it was checked.** Playwright WebKit on a Mac at 874x402, with the iPhone safe areas applied, and the main screens again at 874x340.
- **Muscle:** my own two-thumb script, on the same touch input a thumb uses.
- **Safecracker:** all eight safes worked out by hand from the map, then played with real taps and drags. Not the solver.
- **Inside Man:** my own "look, then tap one thing" script with real taps.
- **Lookout and Driver:** my own thumbs, not the repo's bots.
- **The long run:** one save went from fresh to the party and back to the decorated hideout. It was played in legs. Each leg began with a full page reload, and I often re-entered a game with a test hook rather than through the hideout.
- **Losses:** the Muscle and Driver were lost by not touching anything, the Inside Man by playing badly. The other loss scenes came from test hooks.

## Section 1, point by point

| # | Promise | Verdict | Evidence |
|---|---|---|---|
| 1 | Opens into the hideout | **Met** in a browser | Fresh save, one pink "Start here: The Muscle". Home Screen install not tested. |
| 2 | Each game reaches a win, a result and a reward | **Met** | All five won by my own thumbs on one save. The Driver was won first try without drifting once. Every result showed its cash, digit and favor. |
| 3 | Lose, find it funny, retry in one tap | **Met** | Eviction survey, photo evidence, resignations and crash judges all end on a pink "Again!". The Inside Man restarts at the shift you lost. |
| 4 | See when a crew member could help, go there in one tap | **Met, with a major flaw** | All five cards appear at the obstacle and the button works. After the first offer, the helper says somebody else's line (finding 1). |
| 5 | Come back with help and notice | **Met, with a major flaw** | The help is visible in all five games. The thank-you line is wrong for the same reason (finding 1), and the full circle loses the way back (finding 2). |
| 6 | Win all five, open the safe, get the party | **Met** | Crew scene, dial and wheel by thumb, door, party, summary, decorated hideout. It is the best part of the game. |

No blockers.

## The first 60 seconds of each game

- **Hideout:** clear. One pink button, and the matching name tag is pink.
- **Muscle:** how to move and aim is clear. You are attacked while still reading: with no touch at all you lose 26 seconds in. Nothing says "Patience" is health, but the face on the mug makes it easy to guess.
- **Safecracker:** the clearest start of the five. One mirror, one lock, one line of text.
- **Lookout:** clear. "Tap to clock on", "Tap where you want to walk", and the goal at the top: "Beat Bus Stop Man".
- **Inside Man:** excellent. It waits for you, with an arrow at each step. The shift clock is a doughnut being eaten, which nobody explains.
- **Driver:** steering is clear, the goal is not (finding 8).

## The chain of help

I accepted every offer: Muscle, Inside Man, Lookout, Driver, Safecracker.
- **Where you are and why:** the card is clear every time. On arrival nothing mentions the trip, so the only reminder is "Back to..." after you win.
- **Coming back:** winning the Safecracker, Driver, Lookout and Inside Man in turn led back one step each time, ending at the turret room.
- **Is the help felt?** Strongly in the Driver (a garage of ducks), the Lookout (a pink district loads, and training adds two levels) and the kitchen (the inspector plays on his phone and waves a violation through). Less in the Muscle (finding 7).

## Findings

### Major

**1. After the first offer of help, every helper says the first helper's lines.**
- Reproduce: in one sitting, without reloading, reach the turret room and tap "Go to The Inside Man". Get one violation there. Accept each offer after that.
- Saw, word for word:

| Who is on the radio | What they say |
|---|---|
| The Lookout | "I'm catering that turret room. As a real chef, obviously." |
| The Driver | "Turret operator? He never skips my lasagna. Nobody wakes after." |
| The Safecracker | "I'm catering that turret room. As a real chef, obviously." |
| The Muscle | "Turret operator? He never skips my lasagna. Nobody wakes after." |

- The thank-you lines do the same. With all help earned, the Safecracker opens the garage with "Inspector's sorted. He lost to my sock."
- The card underneath is always right. A reload hides the bug, which is probably why it was missed.
- File: `draw()` in `src/ui/ui.ts`. It keeps one shuffled bag per key and ignores the list passed later. All five games use the keys `offer` and `active`.
- The same cause affects two more places in `src/games/muscle/index.ts`. `start` is shared by the "start" and "resume" lines: coming back to floor two after starting the raid in the same sitting, she says "Morning. Is this the queue for robbing?". `flat` is shared by robots and the boss (read from the code).
- Fix: start a new bag when the list differs from the one stored, or add the list's owner to the key. Add a test that opens two games in one session.

**2. Going all the way round the circle forgets the way back.**
- Reproduce: accept all five offers, the last being Safecracker to Muscle at safe 7. Win the Muscle.
- Saw: only "Hideout" and "Play again". No "Back to The Safecracker", though that is where you were and who the favor helps. The Driver, Lookout and Inside Man are forgotten too. The hideout does suggest the Safecracker next, and the six solved safes are kept.
- File: `followLink()` in `src/core/shell.ts`. If the helper is already on the trail, the trail is cut back to before them.
- Fix: always set `returnTo` to the game you are leaving, and only remove the earlier copy of the helper from the trail.

### Minor

**3. A mirror dropped with your thumb on the ring goes back to the tray.**
- Reproduce: safe 3, drag a mirror until your thumb is on a brass ring, and let go.
- Saw: it misses on all eleven rings I tried in safes 3 and 6. The mirror rides above the thumb, so the thumb must be 10 to 30 px below the ring. Where rings are stacked it lights the one above. This is the first drag in the game.
- File: `carry()` and `dropTarget()` in `src/games/safecracker/index.ts`.
- Fix: if no ring is under the mirror, accept the ring under the thumb.

**4. Robots still freeze at the corner round 1 named.** See "Round 1 fixes".

**5. The Lookout's shift clock still says "1 min" after five minutes.** See "Round 1 fixes".

**6. Leaving a help trip leaves a stale "Back to...".**
- Reproduce: go from the Muscle to the Inside Man to the Lookout, then reload. The hideout says "Start here: The Muscle" and nothing about the trip. Play the Muscle and win.
- Saw: the main button is "Back to The Inside Man", whose help you no longer need.
- File: `finish()` in `src/core/shell.ts`.
- Fix: offer "Back to" only if the game just won is the one the trip went to. In the hideout, suggest the unfinished stop.

**7. The sleeping turret operator is easy to miss.**
- Reproduce: enter the turret room with the lasagna delivered and follow the arrow.
- Saw: from the door he is hidden behind a counter. Only three small Zs show, next to the arrow. "Turret room served" appears at once and the arrow points past him to the lift. I was through in about six seconds.
- File: `SLEEPER` in `src/games/muscle/layout.ts`, `fight()` in `src/games/muscle/index.ts`.
- Fix: put him in line with the door, or hold the arrow until you are level with him.

**8. The Driver does not say how you win, and ignores your first steer.**
- No text says "lose them" or "reach the end". The thin white progress line under the gauge is unlabeled.
- The first doughnut stand arrives about a second after you get control. Steering is switched off for the two-second cutaway while the prompt still reads "Slide a thumb to steer".
- "Hold the other thumb to drift" stays up through both chases if you never drift.
- File: `src/games/driver/index.ts` lines 73 and 111, and the prompts in `src/games/driver/lines.ts`.
- Fix: a two-second "Lose the law" at the start, no prompt during the cutaway, and drop the drift prompt after about 20 seconds.

**9. On the phone map, tapping towards the top left opens the staff page.** The inspector is up and to the left of the bridge, and the staff panel covers that corner (about a third of the width). File: `draw()` in `src/games/lookout/phone.ts`. Fix: a smaller panel, or an arrow to the next rival.

**10. Messages cover speech in the raid.** "Tray gone", "Armour gone" and "That is a proper dinner" land on top of the robot's speech bubble. File: `phase()` in `src/games/muscle/index.ts` and `.toast` in `src/ui/style.css`. Fix: show one at a time, or move the message lower.

**11. The help card's two buttons are 40 px tall** in all five games, under the project's own 44 px rule. File: `.btn.small` in `src/ui/style.css`.

**12. After the party, the crew still guess what is in the safe.** The Muscle found her copper ladle, then says "It'll be the good soup ladle, petal." File: `BICKER` in `src/hideout/lines.ts`. Fix: a few lines for afterwards.

**13. Small ones.**
- Cash reads "$1324" in the hideout and "$1,324" in the summary.
- Result labels mix "Robots flattened" with "dishes served".
- The Plan's Driver to Lookout arrowhead is mostly hidden under the Lookout's "?" badge.

### Taste

**14.** "Beaten in a layby" is the headline for winning the Lookout. It reads like a loss.
**15.** An outfit is bought on the first tap, with no second tap. $400 can go while scrolling.

## Consistency

- **Text:** nothing under 13 px at either height.
- **Buttons, radio, cards:** the same everywhere. The kitchen alone puts its own crew's speech at the bottom, which suits that layout.
- **Spelling:** British throughout, with "favor" as the one intended exception. No slips found in the lines I read.
- **Tone:** very even. I found no joke that needed explaining.

## Comfort

- **Flashing:** fine. I measured the brightness of every frame in ten busy moments. The worst was 2.5 whole-screen changes a second, in the boss fight, against a limit of 3. Tapping fireworks six times a second never made the screen flash.
- **Motion:** camera shake reaches nearly full strength in the boss fight, and there is no way to turn it down. iOS "Reduce Motion" is ignored. A "Camera shake" slider in Settings would help anyone who feels queasy.
- **Color alone:** not relied on. Types have icons, tickets have pictures, the chase has metres, robots raise their arms and speak before attacking.
- **Sound alone:** nothing needs it.

## Round 1 fixes

| Finding | Holds? |
|---|---|
| 1 Lookout cash off screen | Yes. Ends at 706 px of 874. |
| 2 Radio over the chase gauge | Yes. No overlap in 54 samples, and the radio is up 26% of the time. |
| 3 Stuck speech strip | Yes |
| 4 Purple void | Yes |
| 5 Held thumb on the wheel | Yes. 124 frames held, 126 lifted. |
| **6 Robots freeze at corners** | **Partly.** Three of the four corners I tried now work. The one round 1 gave as its example does not. |
| 7 New staff note | Yes |
| 8 Start over | Yes for the Safecracker, which I played. It asks twice and goes back to safe 1. |
| 9, 10, 11 Plan, close button, small text | Yes |
| 12 Put the pan away | Yes |
| 13 Wrong directions | Yes, in the text |
| 14 Help cards hidden on the suggested route | Left as it was |
| **15 Nested trips** | **Partly.** Works until the circle closes (finding 2). |
| **16 Small ones** | Arrows, banner, portrait arrow and broken save: yes. **Shift clock: no.** |

- **6 in detail.** Stand at x 7.4, z -1.06 in the lobby with a greeter or bouncer coming from x 5.2, z -3.2. It stays in `chase`, 1.3 to 1.7 m away, for all 30 seconds I watched. Facing it with the ladle for 15 seconds did not flatten it either, because the shots hit the cupboard. The new `jam` counter in `src/games/muscle/sim.ts` never builds up. The robot jitters at 0.34 m/s every other frame, just over the 0.3 limit, and the counter falls twice as fast as it rises. Fix: measure movement over half a second instead of one frame.
- **16 in detail.** `end()` in `src/games/lookout/index.ts` uses `this.clock`, but `won()` has just set that clock to 0. Five minutes in a fight, then a win, shows "1 min". Fix: keep the time before resetting.

## The five weakest pictures

It is a handsome game, and these are weak only next to the rest.

1. **All four losing result screens.** The crew bow so far that you see the top of a head and no face, on the same purple wall. The sad face is the joke. Cause: `sulk` in `src/characters/clips.ts` bends spine, chest and head by 62 degrees in all. Fix: halve the head and chest, so the eyes look up at you.
2. **The Lookout's winning result.** Shoulders in, face under the hair, looking at the phone. It reads as another loss. Fix: a glance up and one raised fist, as the party already does.
3. **The doughnut stand owner's close-up.** A pale ball with visible flat sides fills the left of the picture. Cause: low-detail debris right in front of the camera, in the cutaway at `src/games/driver/index.ts:111`. Fix: hide debris within 1.5 m of that camera.
4. **The docks in the second chase.** Big, dark, blank walls on the bends, next to the richest streets in the game. Fix: lit windows, a mural or a crane in `src/games/driver/dress.ts`.
5. **The turret room from the door, with help.** The best joke in the room is behind a cupboard (finding 7).

## Not checked

- Sound, frame rate, a real iPhone, a real install, and how the thumbs feel.
- Running out of memory after long play.
- The tuning menu, portrait mode, interruptions, and damaged saves beyond one. Round 1 covered these.
- Win rates. My scripts won nearly everything early, so the game leans easy, as asked. That is not proof for a person.
- `npm run check` passes.
