import type { CrewId, GameId } from '../core/types';

export const LINK_IDS = ['faceplate', 'garage', 'wifi', 'inspector', 'lasagna'] as const;
export type LinkId = (typeof LINK_IDS)[number];

export interface Link {
  id: LinkId;
  from: CrewId;
  to: GameId;
  /** Name of the favor, as the player sees it. */
  favor: string;
  /** What stands in the way without help. */
  obstacle: string;
  /** What changes with help. */
  effect: string;
  /** Radio call at the obstacle, spoken by the helper. Twelve words or fewer each. */
  offer: string[];
  /** Radio call when the favor is active, spoken by the helper. */
  active: string[];
}

/** Winning `from`'s game grants the favor used in `to`'s game. Each crew member helps exactly one other. */
export const LINKS: Record<LinkId, Link> = {
  faceplate: {
    id: 'faceplate', from: 'muscle', to: 'safecracker',
    favor: "A robot's shiny faceplate", obstacle: 'The hardest puzzles use only the mirrors given', effect: 'One spare mirror on the hard puzzles',
    offer: ['Need a mirror, petal? I know a robot with a lovely face.', "Short a mirror? I'll borrow a face. They won't need it."],
    active: ["That's a robot's face, petal. Mind the smile.", 'I asked nicely for that faceplate. Then I took it.'],
  },
  garage: {
    id: 'garage', from: 'safecracker', to: 'driver',
    favor: 'The garage remote', obstacle: 'A shut garage gate forces the long detour', effect: 'The gate opens onto a shortcut',
    offer: ["THAT GATE'S MY DEPARTMENT! WAIT FOR ME, OR GO THE LONG WAY!", 'GATE? I DO GATES! THERE IS A REMOTE IN A SAFE!'],
    active: ['I AM PRESSING THE BUTTON! IT IS A VERY GOOD BUTTON!', 'GATE OPEN! YOU ARE WELCOME! I AM WHISPERING!'],
  },
  wifi: {
    id: 'wifi', from: 'driver', to: 'lookout',
    favor: 'Parked near better Wi-Fi', obstacle: '"No signal" blocks the bonus area', effect: 'The bonus area loads',
    offer: ["No signal? I'll park nearer. Parking is mostly confidence.", 'I can move the van closer. Legally, or quickly.'],
    active: ["Parked by the good Wi-Fi. Technically it's a fountain.", 'Full bars. Both kinds. I am on a pavement.'],
  },
  inspector: {
    id: 'inspector', from: 'lookout', to: 'insideman',
    favor: 'The inspector owes us one', obstacle: "Three violations and you're out", effect: 'The inspector ignores one violation',
    offer: ['I could beat that inspector at Wretches. He cries.', "The inspector plays Wretches. I'll make him owe me."],
    active: ['He owes me one. He saw nothing. Like me.', "Inspector's sorted. He lost to my sock."],
  },
  lasagna: {
    id: 'lasagna', from: 'insideman', to: 'muscle',
    favor: 'An enormous lasagna', obstacle: 'The turret room is a hard fight', effect: 'The turret operator is fast asleep',
    offer: ['Turret operator? He never skips my lasagna. Nobody wakes after.', "I'm catering that turret room. As a real chef, obviously."],
    active: ['He had nine portions. Do tiptoe past my best review.', 'Shh. That is what a full turret operator looks like.'],
  },
};

export const linkInto = (game: GameId): Link => Object.values(LINKS).find((l) => l.to === game)!;
export const linkFrom = (crew: CrewId): Link => Object.values(LINKS).find((l) => l.from === crew)!;
