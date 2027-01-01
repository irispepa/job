import type { GameFactory, PlaceId } from './types';

/** Every place in the game, each in its own download. */
export const PLACES: Record<PlaceId, () => Promise<GameFactory>> = {
  hideout: async () => (await import('../hideout/index')).default,
  finale: async () => (await import('../finale/index')).default,
  muscle: async () => (await import('../games/muscle/index')).default,
  safecracker: async () => (await import('../games/safecracker/index')).default,
  lookout: async () => (await import('../games/lookout/index')).default,
  insideman: async () => (await import('../games/insideman/index')).default,
  driver: async () => (await import('../games/driver/index')).default,
};

/** Loading screen titles and lines. */
export const LOADING: Record<PlaceId, { title: string; lines: string[] }> = {
  hideout: { title: 'The Hideout', lines: ['Ordering more chairs…', 'Hiding the plan in plain sight…', 'Denying everything…', 'Counting the crew. Recounting…'] },
  finale: { title: 'The Final Job', lines: ['Everyone is pretending to be calm…', 'Synchronising watches. None match…'] },
  muscle: { title: 'The Muscle', lines: ['Warming up the soup…', 'Ironing the apron…', 'Practising please and thank you…', 'Asking the robots to form a queue…'] },
  safecracker: { title: 'The Safecracker', lines: ['CLEARING THROAT…', 'SNEAKING LOUDLY…', 'POLISHING THE MIRRORS! BY SHOUTING!', 'TURNING IT UP…'] },
  lookout: { title: 'The Lookout', lines: ['Charging the phone…', 'Not checking the cameras…', 'Ignoring a loud noise…', 'Downloading one more wretch…'] },
  insideman: { title: 'The Inside Man', lines: ['Updating the CV…', 'Forgetting the mission…', 'Practising a firm handshake…', 'Simmering…'] },
  driver: { title: 'The Driver', lines: ['Adjusting the mirrors. Losing one…', 'Disputing a parking ticket…', 'Finding reverse…', 'Ignoring the sat nav…'] },
};
