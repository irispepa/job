import type { CrewId } from '../core/types';

type Exchange = Array<[CrewId, string]>;
/** Nobody agrees what is in the safe. Twelve words or fewer each. */
export const BICKER: Exchange[] = [
  [['muscle', "It'll be the good soup ladle, petal. Solid copper."], ['safecracker', "IT'S A SAFE! WITH A SMALLER SAFE IN IT!"]],
  [['driver', "It's my licence. They locked it up out of fear."], ['lookout', 'Huh? Who are you?']],
  [['insideman', "I can't discuss the safe. I work for Mister Glaze."], ['muscle', "You work for us, love."], ['insideman', 'Interesting. Do we offer dental?']],
  [['lookout', "It's the router. Obviously it's the router."], ['driver', "Who'd lock up a router?"], ['lookout', 'Someone with taste.']],
  [['safecracker', 'I AM BEING VERY DISCREET ABOUT THIS!'], ['muscle', 'We know, petal. So does the street.']],
  [['driver', 'Nine of those tests were basically passes.'], ['muscle', 'You drove through the test centre, dear.'], ['driver', 'Through it. Not into it.']],
  [['insideman', "Has anyone seen my other clipboard? It's for promotions."], ['safecracker', 'IS IT IN THE SAFE?']],
  [['lookout', "All clear. I assume. I'm on level nine."], ['safecracker', 'WHO IS WATCHING THE DOOR?'], ['lookout', 'There is a door?']],
  [['muscle', 'Has everyone eaten? Nobody robs a tower on toast.'], ['driver', 'I had a traffic cone.'], ['muscle', "That's not a food, petal."]],
  [['insideman', 'When this is over, I want a corner office.'], ['driver', 'When this is over, I want a corner.']],
  [['safecracker', 'SHOULD WE TALK ABOUT THE BIG SAFE?'], ['muscle', 'No.'], ['insideman', 'What safe?']],
];
/** Once the safe is open there is nothing left to guess. */
export const SETTLED: Exchange[] = [
  [['muscle', 'Best ladle I ever stole, petals.'], ['safecracker', 'BEST SMALLER SAFE!']],
  [['driver', 'I have a licence now. Get in. Get out. Get in.'], ['muscle', "It's laminated, dear. By you."]],
  [['lookout', 'Five bars. I have not blinked since midnight.'], ['insideman', 'That is not in your development plan.']],
  [['insideman', 'As Deputy Head of Soup, I call this meeting to order.'], ['driver', 'Is there soup?'], ['insideman', 'There is a vision for soup.']],
  [['safecracker', 'THERE IS A SAFE IN MY SAFE! I DARE NOT OPEN IT!'], ['muscle', 'Save it for next year, petal.']],
  [['muscle', 'Who is sweeping up this confetti?'], ['lookout', 'What confetti?']],
  [['driver', 'So nobody actually stole anything?'], ['safecracker', 'I STOLE THE SHOW!']],
];
export const AFTER: Record<CrewId, { won: string[]; lost: string[] }> = {
  muscle: { won: ['I flattened the lot and thanked each one.', 'Lovely tower. Shame about all the dents.'], lost: ['They were ever so polite throwing me out.', 'I gave them four stars. The lift was slow.'] },
  safecracker: { won: ['I OPENED IT QUIETLY! DID YOU HEAR?', 'CLICK! THAT WAS THE BEST CLICK!'], lost: ['SORRY! SORRY ABOUT THE ALARM! SORRY!', 'THE ALARM WAS LOUDER THAN ME! RUDE!'] },
  lookout: { won: ['The inspector owes me. I own a civil servant.', 'Won. Did something happen behind me?'], lost: ['My wretches quit. One left two stars.', "I'm fine. It's just a game. I'm not fine."] },
  insideman: { won: ["I've been promoted. I may not have time for crime.", 'I have a badge now. It has my face.'], lost: ['Three violations. One of them was soup on soup.', "I've written myself a warning letter."] },
  driver: { won: ['Lost them. Also lost a door. Whose door?', 'Flawless. Do not look at the van.'], lost: ['That wall was not there when I learned.', 'The judges were biased. Against walls.'] },
};
export const ON_TAP: Record<CrewId, string[]> = {
  muscle: ['Shall we, petal? I have made sandwiches.', 'I only ask nicely once. Then I ask with this.', "Robots just need feeding. Or flattening. I'll see.", 'Hold my cardigan, love.'],
  safecracker: ['OH GOOD! SOMEONE TO WHISPER TO!', 'I HAVE THE SOFTEST HANDS IN THE BUSINESS!', 'SHHH! I AM CONCENTRATING!', 'LASERS! MIRRORS! INDOOR VOICES!'],
  lookout: ['One sec. This one is nearly caught.', "I'm watching. It's just that I'm watching this.", 'Mm.', 'If anything happens, text me.'],
  insideman: ["Welcome to Glaze Tower. I mean, hello, criminals.", 'Is this about my appraisal?', 'I am deep undercover. Who is asking? Who am I?', "I've updated my five year plan. It's mostly soup."],
  driver: ['Get in. Mind the door. There is no door.', 'Mirror, signal, something, something, go.', 'I have never hit anything I did not resent.', "Eleven tests. That's experience."],
};
export const SAFE_LINES: Exchange[] = [[['muscle', "We don't talk about that, petal."]], [['driver', 'What safe?']], [['safecracker', 'I HAVE NOT MENTIONED IT! NOT ONCE!']], [['insideman', "It's a filing cabinet. With a wheel. And guards."]], [['lookout', 'Is that new?']]];
export const ALL_DONE: Exchange = [['muscle', 'That is all five, petals. It is time.'], ['safecracker', 'ARE WE FINALLY TALKING ABOUT THE SAFE?']];
