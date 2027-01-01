# Review, round 2 (in progress)

Partial notes, committed early in case a usage limit interrupts.

- Chain of help, Muscle to Inside Man to Lookout to Driver to Safecracker: each offer is clear, and wins lead back one step at a time.
- Accepting the fifth offer (Safecracker to Muscle) closes the circle and forgets the way back. Winning the Muscle then offers only "Hideout". `src/core/shell.ts` `followLink`.
- A reload in the middle of a help trip opens the hideout with "Start here: The Muscle" and nothing about the trip.
- A mirror dropped with the thumb exactly on a brass ring goes back to the tray (every ring, safes 3 and 6).
- All eight safes solved by hand in par. Both chases won first try without drifting; the drift prompt stays up for all three minutes.
- MAJOR: after the first offer of help in a sitting, every helper speaks the first helper's lines ("Turret operator? He never skips my lasagna", said by the Lookout, the Driver, the Safecracker and the Muscle). Same for the thank-you lines. `src/ui/ui.ts` `draw()` keeps one bag per key and ignores the new list; all games use the keys `offer` and `active`.
