import type { CrewId } from '../core/types';

/** Everybody says 12 words or fewer, nobody has a name, and the Safecracker has one volume. */
export type Said = [CrewId, string];

export const OPENING: Said[] = [['muscle', 'Well, petals. There she is.'], ['lookout', 'There who is?'], ['safecracker', 'THE SAFE! THE ONE WE NEVER MENTION!']];

/** What is in it. Everyone is certain, and somebody always answers. */
export const CLAIMS: Record<CrewId, { says: string; reply: Said }> = {
  muscle: { says: "It's the good soup ladle. Solid copper. I can smell it.", reply: ['driver', 'You can smell a ladle?'] },
  safecracker: { says: 'IT IS A BIGGER SAFE! OBVIOUSLY!', reply: ['insideman', 'Inside a smaller safe?'] },
  lookout: { says: "It's better Wi-Fi. I can feel a bar.", reply: ['muscle', "That's the door handle, love."] },
  insideman: { says: 'My promotion. Framed, I imagine. Tastefully.', reply: ['lookout', 'You work here?'] },
  driver: { says: "My licence. They locked it up because they were frightened.", reply: ['safecracker', 'I AM FRIGHTENED TOO!'] },
};
export const CLAIM_ORDER: CrewId[] = ['muscle', 'safecracker', 'lookout', 'insideman', 'driver'];
/** All at once, faster and faster. */
export const BICKER: Said[] = [['muscle', 'Ladle.'], ['safecracker', 'SAFE!'], ['driver', 'Licence.'], ['insideman', 'Promotion.'], ['lookout', 'Wi-Fi.'], ['safecracker', 'BIGGER! SAFE!'], ['muscle', 'Soup. Ladle.'], ['driver', 'Nine were passes!']];
export const SETTLED: Said = ['muscle', 'Only one way to find out, petals.'];

export interface Help { intro: string; nag: string[]; nudge: string; lock: string }
/** One number each, and one way of helping each. */
export const HELP: Record<CrewId, Help> = {
  muscle: { intro: "Mine's a one, petal. I'll just lean on it.", nag: ['One, please, safe. If it is no trouble.', 'Take your time, love. I am only leaning.', 'I have leaned on worse than you, dear.', 'One lump. One number. One polite request.'], nudge: 'Allow me, petal. Mind your thumb.', lock: 'There. Manners.' },
  safecracker: { intro: 'TWO! IT IS TWO! SHHH! I AM LISTENING!', nag: ['I CAN HEAR IT THINKING ABOUT TWO!', 'TWO! LIKE ONE! BUT AGAIN!', 'QUIETLY! TWO! QUIETLY!', 'IT HAS A HEARTBEAT! NO! THAT IS MINE!'], nudge: 'WATCH THESE SOFT, SILENT HANDS!', lock: 'IT WHISPERED BACK!' },
  driver: { intro: 'Zero. A perfectly good score on a test.', nag: ['Zero is just a very round ten.', 'I have had zero lots of times. Lovely number.', 'Nobody can take marks off a zero.', 'Mirror. Signal. Zero.'], nudge: "Budge over. I'll drive.", lock: 'Zero! Told you. Full marks.' },
  lookout: { intro: "It's two. It was in the group chat.", nag: ['Still two. I am not checking again.', 'Two. It got three likes.', 'Tell me when it opens. Or text.', "It's two. My battery is also two."], nudge: 'Ugh. Fine. One hand.', lock: 'Cool. Liked.' },
  insideman: { intro: 'Seven. Will this reflect well on my appraisal?', nag: ['Where do I see myself in five years? Seven.', 'Seven out of five. Exceeds expectations.', 'Could you mention seven to my manager?', 'I would call this a stretch goal.'], nudge: 'Let me take ownership of this.', lock: 'Please put that in writing.' },
};

export const WHEEL = {
  intro: ['muscle', 'Now the wheel. All together, petals.'] as Said,
  heave: [['safecracker', 'HEAVE! IN A WHISPER!'], ['driver', 'Lean into the corner!'], ['insideman', 'Teamwork! Write that down!'], ['muscle', "She's coming, loves!"]] as Said[],
  nag: [['muscle', 'Round and round, petal. Like gravy.'], ['lookout', 'Is there an app for this?'], ['insideman', 'I delegate this to you.'], ['driver', 'Full lock! Other lock! Any lock!']] as Said[],
  nudge: ['muscle', 'Stand back, love. I do jars.'] as Said,
};
export const DOOR = { shh: ['safecracker', 'SHHHHHH!'] as Said, hum: ['driver', 'Is it... humming?'] as Said, petals: ['muscle', 'Petals?'] as Said };

export const PARTY = {
  first: ['safecracker', 'HAPPY NEW YEAR!'] as Said,
  after: [['muscle', 'Oh, it was a party, petals!'], ['insideman', 'Is this in the budget?'], ['lookout', 'Someone turned the brightness up.']] as Said[],
  robots: ['Happy New Year! Please mind the step!', 'We let ourselves in! So sorry!', 'Your break-in was rated five stars!', 'May we confiscate a sausage roll?', 'This is the nicest crime all year!', 'Kindly enjoy yourselves! That is an order!'],
  inspector: ['No violations. I checked twice.', 'I am writing up the cake. Favourably.', 'This party passes.'],
};
/** Each of them was a little bit right. */
export const GIFTS: Record<CrewId, { says: string; reply: Said }> = {
  muscle: { says: 'Oh, petals. Solid copper. I need a moment.', reply: ['driver', 'It does smell of ladle.'] },
  safecracker: { says: 'ANOTHER SAFE! I KNEW IT! SAFES ALL THE WAY DOWN!', reply: ['insideman', 'Smaller, though.'] },
  lookout: { says: 'Full bars. Every bar. I might cry. Online.', reply: ['muscle', 'Lovely, dear. Look up.'] },
  insideman: { says: "I'm Deputy Head of Soup! I accept! Who do I thank?", reply: ['muscle', 'You work for us, love.'] },
  driver: { says: 'Passed! Twelfth time lucky! Eyes shut in the photo!', reply: ['safecracker', 'THEY WERE SHUT FOR THE TEST TOO!'] },
};
export const GIFT_ORDER: CrewId[] = ['muscle', 'insideman', 'driver', 'safecracker', 'lookout'];
export const GLAZE = { storm: ['That is MY tower! Those are MY robots!', 'Stop enjoying this at once!'], offer: ['muscle', 'Happy New Year, petal. Eat something.'] as Said, melt: 'Oh. Oh, that is very good.', dance: 'This was my idea!' };
export const LOOKS_UP: Said[] = [['lookout', 'Oh.'], ['lookout', 'Has that always been there?']];
export const CHEERS: Said[] = [['muscle', 'Has everyone eaten?'], ['safecracker', 'I LOVE YOU ALL AT A NORMAL VOLUME!'], ['driver', 'Nobody let me drive home. I insist on driving.'], ['insideman', 'Best away day ever.'], ['lookout', 'I posted it. Nobody online. They are all outside.'], ['muscle', 'Same again next year, petals?'], ['safecracker', 'TWENTY TWENTY SEVEN! IT OPENS WITH A CLICK!'], ['driver', 'New year, same van.'], ['insideman', 'I have resolved to remember who I work for.'], ['lookout', 'That one looked like a doughnut. They all do.']];

export const PROMPTS = { hurry: 'Tap to hurry them', dial: 'Circle your thumb on the dial', wheel: 'Spin the wheel', fireworks: 'Tap the sky', done: 'Count the money', home: 'Back to the hideout' };
