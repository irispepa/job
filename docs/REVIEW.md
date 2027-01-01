# Review, round 1

An outside look at `65155e7`, by someone who had not seen the project. Nothing in `src/` was changed.

**How it was checked.** Playwright WebKit on a Mac at 874x402, with a spot check of the main screens at 874x340. Safe areas were forced to 62 px left and right and 21 px at the bottom, because a desktop browser reports none. About 30 scripted sessions, with contact sheets or full-size pictures of every place.
- Muscle: played through by a clumsy two-thumb script on real touch events and the real pan button.
- Safecracker: all 8 safes solved with real taps and drags. The moves came from the game's own solver.
- Inside Man: real taps landed up to 13 px off target. The choices came from the repo's clumsy bot.
- Lookout and Driver: played by the repo's own bots, which press the same touch input.
- Final Job: dial turned by a dragged finger, from a save with all five games marked won. I did not play one unbroken run from fresh save to party.
- Test hooks were used to reach help points, losses and special moments quickly.

**Not checked:** sound (nobody has heard it, including me), frame rate, a real iPhone, and a real Home Screen install. Win rates here are from bots, so how hard it feels is still open.

## Section 1, point by point

| # | Promise | Verdict | Evidence |
|---|---|---|---|
| 1 | Opens into the hideout | **Met** in a browser | A fresh save lands in the hideout with one pink "Start here: The Muscle". Manifest, icon and standalone display are present. Install itself not tested. |
| 2 | Each game reaches a win, a result and a reward | **Met, with one flaw** | All five won from a fresh save without help, at default settings, and each gave its digit and favor. The Lookout's reward is cut off the screen (finding 1). |
| 3 | Lose, find it funny, retry in one tap | **Met** | Eviction survey, judges on the moon, photo evidence and mass resignation all lead to a pink "Again!". The Safecracker has no fail state, as briefed. |
| 4 | See when a crew member could help, go there in one tap | **Met** | All five cards appeared at the obstacle, with portrait, effect and a working button. See finding 14 for when players will not see them. |
| 5 | Come back with help and notice | **Met** | All five trips made with the real buttons, each with a reload in the middle. "Back to..." worked every time. Robot face in the tray, gate opening, map loading, inspector on his phone, operator asleep. |
| 6 | Win all five, open the safe, get the party | **Met** | Played from the hideout button to the party and back: 150 seconds. The hideout is decorated afterwards. |

No blockers. I could not get stuck or crash it in normal use. The one easy way to lose progress is finding 8.

## Findings

Severity: **major** = spoils something the owner will certainly see. **Minor** = a real flaw, small or rare. **Taste** = an opinion.

### Major

**1. The Lookout's cash reward is off the right edge of the result screen.**
- Reproduce: finish the Lookout, win or lose, and read the row of stats.
- Saw: the "earned" box spans 842 to 908 px with the notch and 890 to 956 px without, on an 874 px screen. You see "$2" or nothing. The other four games fit.
- File: `src/results/results.css:7` (one line, never wraps) and the long labels in `src/games/lookout/index.ts:104` ("times everyone fainted").
- Fix: shorten the labels, and let the row wrap or shrink so no game can do this.

**2. In the Driver, the radio hides the chase gauge 41% of the time.**
- Reproduce: play the first chase with a 62 px safe area and watch the top left when anyone talks.
- Saw: the radio starts at 177 px and the gauge ends at 220 px, so the portrait covers the metres and the red end of the bar, which is the part that matters. The van damage picture on the right is partly covered too. The radio was up for 41% of the first 70 seconds. The Muscle has the same overlap with Patience, but only 9% of the time.
- File: `#radio` in `src/ui/style.css`, `.dr-law` in `src/games/driver/driver.css`, chatter timing in `src/games/driver/index.ts`.
- Fix: a narrower radio in the Driver, or the gauge tucked below it. Less chatter would help as well.

**3. A strip of old speech bubble stays stuck to the left edge for the whole chase.**
- Reproduce: start the Driver with a 62 px safe area and wait for Glaze Security to finish a line.
- Saw: a cream strip about 19 px wide, sometimes with the end of a word ("ft.", "er."). It is there during driving, the help card and the crash gag. With no notch it hides properly, which is probably why it was missed.
- File: `src/games/driver/driver.css:15`. `translateX(-120%)` does not include the left inset.
- Fix: `translateX(calc(-120% - var(--l)))`.

### Minor

**4. The Final Job shows an empty purple void just before the dial.**
- Reproduce: let the crew finish bickering, or tap through, and step frame by frame into the dial.
- Saw: about 25 to 30 frames of blank background, a toolbox and a sack, with "Circle your thumb on the dial" over it. It is the only dead moment in the payoff.
- File: `toDial()` in `src/finale/index.ts`. The front wall is hidden and the crew moved at once, while the camera still takes 0.9 s to turn round.
- Fix: cut straight to the dial, or hide the wall after the turn.

**5. Keep your thumb down after the last digit and the wheel ignores you.**
- Reproduce: in the Final Job, enter 7 and keep circling without lifting.
- Saw: nothing moves for about 9 seconds, until the Muscle does it for you. Lifting and pressing again works.
- File: `toWheel()` in `src/finale/index.ts` forgets the finger.
- Fix: carry the held finger over to the wheel.

**6. Robots freeze around corners in the Muscle.**
- Reproduce: in the lobby, stand still at x 7.4, z -1.06 with a greeter or bouncer coming from x 5.2, z -3.2. Three of the four corners I tried did this with both types.
- Saw: the robot stops about 1.7 m away in `chase` and does nothing for as long as you stand there (28 of 30 seconds measured). Neither side can hit the other. Moving half a metre ends it.
- File: `src/games/muscle/sim.ts:221`. It stops when close, without checking that the way is clear.
- Fix: only stop when `straight` is also true.

**7. "New staff! Tap the faces, top left" appears while the radio covers the faces.**
- Reproduce: hire your first wretch in the Lookout.
- Saw: both are on screen together. The radio hides the faces and the objective. The note closes itself after 5 seconds and is not shown again.
- File: `endFight()` in `src/games/lookout/phone.ts`.
- Fix: hold the note until the radio is clear, or skip the radio line that once.

**8. "Start over" means three different things.**
- Reproduce: pause, Start over, in each game.
- Saw: the Muscle, Inside Man and Driver go back to their start. The Safecracker on safe 2 reloads safe 2, so it starts nothing over. The Lookout wipes every wretch and beaten rival on one tap, with no second question, next to "Carry on".
- File: `openPause()` in `src/core/shell.ts` only clears `<game>.checkpoint`. The Safecracker uses `safecracker.solved`.
- Fix: clear the Safecracker's progress too, and ask twice as Reset save does.

**9. The Plan's close button covers the Driver's digit.**
- Reproduce: open The Plan with a 62 px safe area.
- Saw: the X spans 764 to 810 px and the digit 762 to 799 px. The 0 is hidden, though the middle row still shows it.
- File: `src/hideout/hideout.css`, `planBoard()` in `src/hideout/overlays.ts`.
- Fix: keep the cards inside the safe area, or move the digit to the card's left.

**10. The wardrobe's close button is squashed to 28 px wide.**
- Reproduce: open Outfits with $1,000 or more and the notch. One full playthrough earns about that.
- Saw: 28 x 46 px, an oval, under the 44 px rule.
- File: `.wardrobe .tabs` in `src/hideout/hideout.css`.
- Fix: `flex: none` on the button, smaller gaps between faces.

**11. Text under 13 px** on The Plan (card status 12 px, favor notes 12.5 px) and in the wardrobe (prices and jokes 12 px). File: `src/hideout/hideout.css:15, 17, 22`.

**12. Nobody tells you to put the pan away.**
- Reproduce: first run of the Muscle. Tap the pan when told to, flatten the big robot, then face the robots with stamps.
- Saw: the pan only reaches 2.75 m, so firing stops and there is no prompt. My script kept the pan and was beaten by the last two robots over 90 seconds.
- File: `tutorial()` in `src/games/muscle/index.ts`.
- Fix: once, when the tray robot is flat and another is out of reach: "Far away? Back to the ladle."

**13. The Safecracker shouts the wrong way in chase two.**
- Reproduce: decline the help at the night gate. One time in three you get it.
- Saw: "GO ROUND! I WILL SHOUT DIRECTIONS! LEFT!" while the sign says "Right, and around". Possibly a joke, but it reads as a bug while you are steering.
- File: `src/games/driver/lines.ts:42`.

**14. The suggested route hides four of the five help cards.**
- Saw: following the pink buttons, each win hands over the next game's help before you reach it. Only the Muscle's card ever appears. The help itself is still announced and visible, so nothing is broken, but the signposting the brief cares about is mostly seen by players who wander.
- Fix: none needed if this is intended. Otherwise let the radio line say who to thank.

**15. A help trip inside a help trip forgets the first one.**
- Reproduce: Safecracker, go to the Muscle, and from there go to the Inside Man. Win both.
- Saw: "Back to the Muscle", then no way back to the Safecracker. The hideout suggests it next, so nobody is lost.
- File: `followLink()` in `src/core/shell.ts`. It keeps one return place, not a list.

**16. Small ones.**
- The Plan shows who is linked but not who helps whom: strings have no direction. (`src/hideout/overlays.ts`)
- The "Happy New Year 2027" banner in the decorated hideout hangs behind a lamp and reads "HA... W YEAR". (`src/hideout/room.ts`)
- "1 minutes on shift" after three and a half minutes: the clock skips fights, and the plural is wrong. (`src/games/lookout/index.ts:104`)
- When Mr Glaze wants a taste, the arrow sits on the oven's timer, which also needs tapping. (`src/games/insideman/hud.ts`)
- A save edited by hand with a nonsense `returnTo` freezes on the next win. Every other kind of damage I tried recovered. (`parseSave()` in `src/core/save.ts`)

**17. Shorter than the brief.** Safes 2 to 6 need only 3 to 6 moves each, against a target of 1 to 3 minutes. The raid took my script about 2 to 3.5 minutes, against about 5. I would leave both alone: nothing drags.

### Tried, and held up
Mashing during loading screens. Pausing, turning to portrait and back, hiding and showing the page, and quitting, in all five games and the Final Job. Reloading mid-trip. Winning twice. Full storage and nine kinds of broken save. Buying everything and wearing it all to the party. Every tuning slider at its lowest and highest in the four games they affect. No page errors apart from the `returnTo` case. `npm run check` passes: 952 tests, about 0.55 MB compressed.

## Does it look good?

Yes, clearly. Strong silhouettes, one palette, real light, and it all belongs to the same heist: the same van, the same portraits of Glaze, the same radio. The Driver smashing a doughnut stand, the Safecracker's last lock and the party are the best moments. The offices and penthouse are the best rooms.

Ugliest frame in each place:
- **Muscle:** close to a lobby column, half the screen is flat beige.
- **Safecracker:** the hard safes on arrival, with the radio and a toast over a third of the board.
- **Lookout:** the map with the radio across the top, hiding the team and the goal.
- **Inside Man:** the power cut, when a small dark kitchen gets smaller and darker.
- **Driver:** night drifting, when purple smoke balls and a parked car fill the lower right.
- **Final Job:** the purple void in finding 4.
- **Hideout:** the Muscle's apron sticks out like a board when she bends.

## Is it funny?

Yes. It is dry, confident and consistent, and each character has a voice. The wide gags (judges holding up "MY CAR", the staff quitting one letter at a time) land without any text.

Best:
1. "Do you have an appointment to rob us?" `src/games/muscle/lines.ts:19`
2. "When we rob... robustly season the soup." `src/games/insideman/lines.ts:22`
3. "I LOVE YOU ALL AT A NORMAL VOLUME!" `src/finale/lines.ts:56`

Weakest:
1. "I call that the ladies' chain." `src/games/driver/lines.ts:5`. A country-dance reference most people will miss.
2. "Synergy. On a plate." `src/games/insideman/lines.ts:6`. Office words with no joke attached.
3. "QUIET AS A MOUSE! A BIG MOUSE!" `src/games/safecracker/lines.ts:23`. The expected line.

- **Over 12 words:** none found.
- **Crew given a name:** none.
- **Jokes explained:** none worth changing.
- **Unkind:** one to reconsider. "You have let yourself get very big, dear." (`src/games/muscle/lines.ts:11`) is a joke about size. The rest is warm.

**Too close to something real?** Lil' Wretches uses the familiar creature-collecting format, but the wretches, the hiring and the words are its own. One headline to change: "Kitchen nightmare, confirmed" (`src/games/insideman/lines.ts:50`) is very near the TV show's name.

## Five things to judge by hand

1. **The Muscle's aim:** look speed, slowdown near robots, and whether firing by itself feels helpful or odd.
2. **The Driver's steering and drift,** and whether you can read the chase gauge while people talk.
3. **Sound:** whether the gibberish voices are charming for ten minutes, and the two big hits (pan, safe door).
4. **Thumb reach in the Inside Man:** ingredients along the bottom edge, in the last busy shift.
5. **The dial in the Final Job:** whether circling a thumb feels like a heavy old safe, and whether you lift it before the wheel.
