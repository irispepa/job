import type { CrewId } from '../core/types';
import type { SaveData } from '../core/save';
import { ORDER } from '../core/combination';

export interface Row { label: string; value: string }
export interface Summary { title: string; quip: string; rows: Row[]; losses: Array<{ id: CrewId; n: number; note: string }>; earned: number }

const NOTE: Record<CrewId, [string, string, string]> = { // never lost, once or twice, a lot
  muscle: ['undefeated, and well fed', 'asked to leave, politely', 'on first-name terms with the floor'],
  safecracker: ['not heard by anyone', 'overheard slightly', 'heard from space'],
  driver: ['a clean licence, in theory', 'some walls involved', 'all walls involved'],
  lookout: ['did not notice winning', 'did not notice losing', 'ran out of battery'],
  insideman: ['employee of the month', 'one written warning', 'several written warnings'],
};
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** The whole heist on one card. Everything is read from the save, and it must cope with a save that has nothing in it. */
export function summarise(d: SaveData): Summary {
  const sum = (r: Record<CrewId, number>): number => ORDER.reduce((a, id) => a + r[id], 0), plays = sum(d.plays), losses = sum(d.losses);
  const hats = d.owned.filter((k) => k.startsWith('hat.')).length, worn = ORDER.filter((id) => d.worn[id].hat).length, favors = new Set(d.favors).size;
  const worst = [...ORDER].sort((a, b) => d.losses[b] - d.losses[a])[0];
  const [title, quip] = ((): [string, string] => {
    if (!plays) return ['Suspiciously Quick', 'You robbed nobody, and still threw a party.'];
    if (!losses) return ['Criminal Genius', 'Not one mistake. It is honestly a little frightening.'];
    if (d.owned.includes('hat.goose')) return ['Goose Management', 'The goose would like it known that it helped.'];
    if (hats >= 4) return ['Hat Based Crime Ring', 'Most of the takings went on hats. Correct.'];
    if (losses >= 15) return ['Extremely Persistent', 'They stopped chasing you out of respect.'];
    if (!favors) return ['Five People, No Teamwork', 'Nobody asked for help. Nobody offered twice.'];
    if (d.losses.driver >= 5) return ['Uninsurable', 'The van has asked to be left out of this.'];
    if (d.losses.safecracker >= 5) return ['Wanted For Noise', 'The neighbours have started a petition. It is loud.'];
    if (losses <= 3) return ['Professionals, Nearly', 'Almost nobody noticed. Almost.'];
    return ['Master Criminals, Technically', 'The safe was yours. You could have asked.'];
  })();
  return {
    title, quip, earned: d.earned,
    rows: [{ value: String(plays), label: plays === 1 ? 'attempt' : 'attempts' }, { value: String(losses), label: losses === 1 ? 'small setback' : 'small setbacks' }, { value: `${favors} of 5`, label: 'favors called in' }, { value: String(hats), label: worn ? `hats bought, ${plural(worn, 'head')} covered` : 'hats bought' }],
    losses: ORDER.map((id) => { const n = d.losses[id]; return { id, n, note: !d.plays[id] ? 'was told about it later' : NOTE[id][n === 0 ? 0 : id === worst && n > 2 ? 2 : n > 3 ? 2 : 1] }; }),
  };
}
