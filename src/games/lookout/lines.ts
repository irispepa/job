import type { RivalId } from './cast';

/** Every word in the game. Twelve words or fewer, and nobody is joking. */
export const LINES = {
  /** The Lookout, to nobody. */
  mutter: ['Nothing on the cameras. Probably.', 'Quiet night. I assume.', "It's going fine behind me. I can tell.", 'I look out with my ears.', "If it mattered it'd be on my phone.", 'Is it warm in here? Nice.', 'Something beeped. Not my beep.', 'Level up. Oh. And the heist.'],
  /** Said during something alarming. */
  duringGag: ['All clear.', "Nope. Nothing. Can't see a thing.", 'Very boring night, this.', 'Someone should watch those.', 'I heard a honk. Ignoring it.', "Still clear. I've not checked, but still."],
  goose: ["That's a pigeon. A confident pigeon."],
  caught: ["Hired. Best thing I've done all night.", 'Welcome aboard. There is no pension.', 'Another one for the family business.', 'They signed. Nobody reads the form.'],
  lostFight: ["I let them win. It's called strategy.", "We'll say that was training.", 'The screen had a smudge on it.'],
  kiosk: ['Free tea. Everyone feels seen.'],
  wifi: ['Full bars. I feel powerful.', 'Oh. The nice bit. I have arrived.'],
  won: ["That's a civil servant in my pocket.", 'He cried. I only blinked twice.', 'Done. Did the heist happen?'],
  lost: ["It's just a game. I'm fine. Shut up.", 'They had lanyards. I got them lanyards.', "I'm not crying. The van is damp."],
} satisfies Record<string, string[]>;
/** The rest of the crew call in. First line theirs, second the Lookout's. */
export const CALLS: Array<['muscle' | 'safecracker' | 'insideman' | 'driver', string, string]> = [
  ['muscle', 'Anything on the cameras, petal?', 'All clear. Wonderful. Bye.'],
  ['safecracker', 'IS ANYONE COMING?', 'Only you. I can hear you.'],
  ['insideman', 'Do you see any health inspectors?', "I'm about to ruin one."],
  ['driver', 'Was that me on camera four?', "No idea. What's camera four?"],
  ['muscle', "Petal, I'm being carried. Is that normal?", 'Sounds restful.'],
];
export const DRIVER_LONG = ['Suit yourself. The signal knows where I am.', 'Fine. Play in the dark like an animal.', 'Your choice. I was going to park anyway.'];

interface Talk { hello: string; ask: [string, string]; win: string; lose: string; after: string }
export const TALK: Record<RivalId, Talk> = {
  bus: { hello: 'The 42 was due in March. Fight me while I wait?', ask: ['FIGHT', 'NOT NOW'], win: 'You win. I owe you one. And a bus fare.', lose: 'Ha! That took my mind off it.', after: "It's due any minute." },
  nan: { hello: "I've crushed fourteen children today, dear. Sit down.", ask: ['FIGHT NAN', 'NOT NOW'], win: 'Well played, dear. I shall owe you something knitted.', lose: 'Have a biscuit, dear. You look beaten.', after: 'Your slippers are coming, dear. Be patient.' },
  inspector: { hello: 'I do not play games. Who told you about James?', ask: ['INSPECT THIS', 'NOT YET'], win: 'James was spotless. SPOTLESS. I owe you one.', lose: 'Your wretches are in breach. All of them.', after: 'I saw nothing.' },
};
export const SHORT_STAFFED = 'Three staff minimum. Regulations. Come back with {n} more.';
/** Mid-fight remarks as the inspector sends the next one out. */
export const INSPECTING = ['That was within tolerance.', 'Form nine. Subsection ouch.', 'James. They have left me no choice.'];
/** Street signs, in the order the town numbers them. */
export const SIGNS = ['GLAZE CANTEEN. Staff only. Staff also discouraged.', 'NORTH: canteen. EAST: lovely. SOUTH: you have been.', 'THE NICE BIT. Needs signal. You have none.', 'LONG STUFF. Contains wretches. Wipe feet after.', 'THE NICE BIT. Please be nice in it.'];
export const SIGN_LOADED = 'THE NICE BIT. Full bars. Mind the topiary.';
export const PROPS_SAY: Record<string, string> = { bin: 'Somebody lives here. They are out.', bench: 'Wet.', stop: 'The 42. Every ten minutes, in theory.', car: 'Parked since the last century.', lamp: 'Humming. Slightly flat.', tree: 'A carrier bag has settled here with its family.', fountain: 'Three coins and a parking ticket.', topiary: 'A hedge doing an impression of a doughnut.', canteen: 'Locked. It smells of ambition.', flats: 'Everyone inside is playing this.', shops: 'Shut. Also shut.', kiosk: 'Stand on the mat for tea.', bags: 'Not wretches. You checked. Twice.', cone: 'It was here first.', vent: 'Warm breath from under the city.', desk: 'Stand on the mat to be trained.', water: 'A shopping trolley looks up at you.', hedge: 'A hedge. It has nothing to add.' };
export const HEALED = ['Tea all round. Morale restored. Biscuits topped up.', 'Everyone cried, then felt better. Biscuits topped up.', 'Two sugars each. Nobody asked questions.'];
export const TRAINED = 'MANDATORY TRAINING complete. Everyone is two levels more tired.';
/** Turned down. */
export const REFUSED = ['{w} wants dental.', '{w} ate the biscuit and left the form.', '{w} has another offer. From a drain.', '{w} would like it in a bigger font.', '{w} is thinking about it. No.'];
export const HIRED = ['No questions asked.', 'Start date: now.', 'References: none.', 'Skills: also none.'];
/** Resignations. {w} is a real member of the team. */
export const REVIEWS: Array<[number, string]> = [
  [2, 'Two stars. Damp.'], [1, 'Managed by a thumb.'], [1, 'Was told there would be lanyards.'], [2, 'Sent out to fight a packet of crisps.'], [1, 'The biscuit was a lie.'], [2, 'Good team. Shame about the boss.'], [1, 'Spent four days in an envelope.'], [3, 'Three stars. The tea was hot.'], [1, 'Would not be thrown at Nan again.'], [1, 'My wages were a smell.'],
];
export const QUIT = ['{w} HAS RESIGNED', '{w} HAS LEFT THE CHAT', '{w} HAS HANDED IN A NOTE', '{w} WOULD LIKE A WORD', '{w} IS WORKING FOR NAN NOW'];
export const RESULT = {
  won: { heads: ['Inspector, inspected', 'James was spotless', 'You own a civil servant', 'Defeated him in a layby'], quips: ['The inspector owes you one. He is still crying.', 'You have his number. It is mostly sobbing.', 'Nothing happened on the cameras. You checked with nobody.', 'Your thumb has been promoted.'] },
  lost: { heads: ['Everybody quit', 'Unfit to manage', 'Closed by the inspector', 'One star. Would not.'], quips: ['{a} and {b} have formed a union.', '{a} left first. {b} held the door.', '{a} asks that you stop calling.', 'Your whole team left. {b} took the biscuits.'] },
};
/** Everything spoken or read, for the length test. */
export const ALL_LINES = (): string[] => [...Object.values(LINES).flat(), ...CALLS.flatMap(([, a, b]) => [a, b]), ...DRIVER_LONG, ...Object.values(TALK).flatMap((t) => [t.hello, t.win, t.lose, t.after]), SHORT_STAFFED, ...INSPECTING, ...SIGNS, SIGN_LOADED, ...Object.values(PROPS_SAY), ...HEALED, TRAINED, ...REFUSED, ...HIRED, ...REVIEWS.map((r) => r[1]), ...QUIT, ...RESULT.won.quips, ...RESULT.lost.quips];
