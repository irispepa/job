# Progress

Read this first if you are picking the work up. The brief is `prompt.md` (sections 1 and 11 define done).

## Status
| Step | State |
|---|---|
| 1 Foundation | Done |
| 2 Rough pass, five games | Done. Order: Muscle + Safecracker, then Driver + Inside Man, then Lookout. Two at a time at most. Each on branch `game/<id>` in its own worktree, editing only `src/games/<id>/` and its tests |
| 3 Integrate | Done: `tests/e2e/path.spec.ts` plays fresh save to party and back to the decorated hideout, with a reload |
| 4 Finish pass | Final Job, balance and hideout done and merged |
| 5 Review, twice | Round 1 done and fixed (`docs/REVIEW.md`). Round 2 done (`docs/REVIEW-2.md`): both majors fixed, minors under way |

## In flight
Each on its own branch, in a worktree under `.claude/worktrees/`. If a run was cut off, continue from the last commit on that branch using `docs/GAME_BRIEF.md`.

| Game | Branch | State |
|---|---|---|
| Safecracker | `game/safecracker` | Merged to `main` |
| Muscle | `game/muscle` | Merged to `main` |
| Driver | `game/driver` | Merged to `main` |
| Inside Man | `game/insideman` | Merged to `main` |
| Lookout | `game/lookout` | Merged to `main` |
| Final Job | `game/finale` | Merged to `main` |

## Decisions
- User approved: npm and Playwright WebKit downloads; commits and pushes to `main` here without asking, no force-push; resuming after usage limits and working right up to them.
- User said: **sound must follow the silent switch.** `audioSession` is `ambient`.
- Design phone is iPhone 17 (874x402), plus 874x340 for the WebKit landscape-launch bug (336512). No `status-bar-style` meta, so the lost band shows page colour at the top and nothing is cut off.
- Remote uses SSH because the GitHub CLI token cannot push workflow files. Pages was already on with Actions as source.
- Name is "The Job". Only runtime dependency is three.js.
- Board order and suggested route are the same: Muscle 1, Safecracker 2, Driver 0, Lookout 2, Inside Man 7. Each helps the next, and the Inside Man helps the Muscle.
- Tone curve is Khronos neutral, in our own small post chain (`src/core/stage.ts`). Characters are one rigid-skinned mesh per head and body.
- `.claude/` stays out of the public repo.

Jan 1, 06:45: the 5-hour limit stopped both builders at about 04:45. Their work was committed as snapshots and both were resumed.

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

## Cut or simplified
- Safes 2 to 6 average about 20 to 60 simulated seconds each, against a brief of 1 to 3 minutes.
- The Lookout takes about 6 to 7 simulated minutes, the Muscle about 3, the Driver about 4.

## Known problems
- The Muscle's lobby never beats the bot. It works as a warm-up.
- No sound has been heard by a person, and nothing has been played on a phone.
