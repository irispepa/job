# Progress

Read this first if you are picking the work up. The brief is `prompt.md` (sections 1 and 11 define done).

## Status
| Step | State |
|---|---|
| 1 Foundation | Done |
| 2 Rough pass, five games | Running. Order: Muscle + Safecracker, then Driver + Inside Man, then Lookout. Two at a time at most. Each on branch `game/<id>` in its own worktree, editing only `src/games/<id>/` and its tests |
| 3 Integrate | To do |
| 4 Finish pass | To do |
| 5 Review, twice | To do |

## In flight
Each on its own branch, in a worktree under `.claude/worktrees/`. If a run was cut off, continue from the last commit on that branch using `docs/GAME_BRIEF.md`.

| Game | Branch | State |
|---|---|---|
| Safecracker | `game/safecracker` | Merged to `main` |
| Muscle | `game/muscle` | Being built |
| Driver | `game/driver` | Being built |
| Inside Man | `game/insideman` | Waiting |
| Lookout | `game/lookout` | Waiting |
| Final Job | none yet | Stub in `src/finale/` until the finish pass |

## Decisions
- User approved: npm and Playwright WebKit downloads; commits and pushes to `main` here without asking, no force-push; resuming after usage limits and working right up to them.
- User said: **sound must follow the silent switch.** `audioSession` is `ambient`.
- Design phone is iPhone 17 (874x402), plus 874x340 for the WebKit landscape-launch bug (336512). No `status-bar-style` meta, so the lost band shows page colour at the top and nothing is cut off.
- Remote uses SSH because the GitHub CLI token cannot push workflow files. Pages was already on with Actions as source.
- Name is "The Job". Only runtime dependency is three.js.
- Board order and suggested route are the same: Muscle 1, Safecracker 2, Driver 0, Lookout 2, Inside Man 7. Each helps the next, and the Inside Man helps the Muscle.
- Tone curve is Khronos neutral, in our own small post chain (`src/core/stage.ts`). Characters are one rigid-skinned mesh per head and body.
- `.claude/` stays out of the public repo.

## Cut or simplified
Nothing yet.

## Known problems
Nothing open.
