# Progress

Read this first if you are picking the work up. The brief is `prompt.md` (sections 1 and 11 define done).

## Status
| Step | State |
|---|---|
| 1 Foundation | Done |
| 2 Rough pass, five games | Done. Order: Muscle + Safecracker, then Driver + Inside Man, then Lookout. Two at a time at most. Each on branch `game/<id>` in its own worktree, editing only `src/games/<id>/` and its tests |
| 3 Integrate | Done: `tests/e2e/path.spec.ts` plays fresh save to party and back to the decorated hideout, with a reload |
| 4 Finish pass | Final Job, balance and hideout done and merged |
| 5 Review, twice | Done. Both rounds fixed (`docs/REVIEW.md`, `docs/REVIEW-2.md`) |

## Next step
Nothing is in flight. All five games, the Final Job and both reviews are merged and live. Waiting for the owner to play it on a phone: feel, sound and frame rate are the open questions. Use the hidden tuning menu (five taps on the hideout title) and bring its copied values back into `src/core/tuning.ts`.

## Measured (bots, 50 seeds unless noted)
| Game | Win without help | With help |
|---|---|---|
| Muscle (400 seeds) | 67% | 88% |
| Driver, both chases | 64% | 92% |
| Lookout | 62% | 82% |
| Inside Man | 72% | 90% |
| Safecracker | no fail state | safes 7 and 8: 6 to 4 and 8 to 5 moves |

- Soak: three rounds of every place at pixel ratio 2 on an M1 Mac held 60 fps with no growth in geometry or textures. Not a phone.
- Checkpoints live in `notes['<game>.checkpoint']`. "Start over" in the pause menu clears it; retry after a loss keeps it.

- Live build opened in WebKit from this Mac: hideout usable in about 2 s, Muscle playable in about 4 s, no errors. All files together are 540 KB compressed.
- Deploys failed unnoticed from 07:25 to 08:20 on Jan 1 (a slow test on GitHub's machine). Push with `scripts/push.sh`, which waits and confirms.

## Round 1 review, what was done
- Fixed: 1 to 13, 15, and all of 16. Every browser test and picture now runs with the iPhone's notch (62 px sides, 21 px bottom).
- Finding 6 went deeper than the suggestion: robots could not reach anyone standing near a wall or sofa. They now can, and leap low furniture when jammed. A test holds seven such spots.
- Left alone: 14 (the suggested route hands over help before each obstacle, so most help cards are seen only by players who wander or go for help early; that is the gentlest route and was kept) and 17 (lengths).

## Round 2 review, what was done
- Fixed: both majors (helpers speaking each other's lines; the way back from a full circle of help trips), and minors 3 to 15.
- Added from it: a Camera shake setting, which starts low for people whose phone asks for reduced motion; buying takes two taps; new hideout chatter for after the party.
- Left for later, in `docs/wishlist.md`: blank walls at the docks in the Driver's second chase, and debris in front of one close-up.

## Cut or simplified
- Safes 2 to 6 average about 20 to 60 simulated seconds each, against a brief of 1 to 3 minutes.
- The Lookout takes about 6 to 7 simulated minutes, the Muscle about 3, the Driver about 4.

## Known problems
- The Muscle's lobby never beats the bot. It works as a warm-up.
- No sound has been heard by a person, and nothing has been played on a phone.
