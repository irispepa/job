# Progress

Read this first if you are picking the work up. The brief is `prompt.md` (sections 1 and 11 define done).

## Status
| Step | State |
|---|---|
| 1 Foundation | Done |
| 2 Rough pass, five games | Done. Order: Muscle + Safecracker, then Driver + Inside Man, then Lookout. Two at a time at most. Each on branch `game/<id>` in its own worktree, editing only `src/games/<id>/` and its tests |
| 3 Integrate | Done up to the Final Job: `tests/e2e/path.spec.ts` plays fresh save to the Final Job's door, with a reload |
| 4 Finish pass | Running: Final Job on `game/finale`, balance fixes on `polish/balance`. Then hideout, characters, whole-game look and sound |
| 5 Review, twice | To do |

## In flight
Each on its own branch, in a worktree under `.claude/worktrees/`. If a run was cut off, continue from the last commit on that branch using `docs/GAME_BRIEF.md`.

| Game | Branch | State |
|---|---|---|
| Safecracker | `game/safecracker` | Merged to `main` |
| Muscle | `game/muscle` | Merged to `main` |
| Driver | `game/driver` | Merged to `main` |
| Inside Man | `game/insideman` | Merged to `main` |
| Lookout | `game/lookout` | Merged to `main` |
| Final Job | `game/finale` | Being built in `src/finale/` |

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

## For the finish pass
- Safecracker: safes 1 to 5 probably take under a minute each; the brief asks for 1 to 3. Consider harder middle safes.
- Muscle: the turret room causes nearly all losses without help; the first two rooms cause none.
- Driver: help makes no measurable difference in chase 1 (86% either way), only chase 2 (80% to 94%). Tyre smoke looks like popcorn. Hugging a wall fills the view with shopfront.
- Inside Man: at 340 px height the speech bubble hides most of the pans. Sound levels unheard.
- Lookout: simulated 6 to 7 minutes to win against a brief of 8 to 12. The inspector fight is about 70 seconds, a little long.
- Checkpoints live in `notes['<game>.checkpoint']`. "Start over" in the pause menu clears it; retry after a loss keeps it.

## Cut or simplified
Nothing yet.

## Known problems
Nothing open.
