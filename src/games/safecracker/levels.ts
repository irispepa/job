import type { LevelDef } from './sim';

/** Eight safes, one idea each. Map letters are explained in sim.ts. Every one is proved solvable by the tests. */
export const LEVELS: LevelDef[] = [
  { id: 'one', teaches: 'a mirror turns the light', tray: '', rows: [
    '.....*.',
    '.......',
    '.......',
    '>....\\.',
    '.......'] },
  { id: 'two', teaches: 'mirrors work in chains', tray: '', rows: [
    '..#...v',
    '\\....*.',
    '/.....\\',
    '/..##..',
    '..#....'] },
  { id: 'place', teaches: 'loose mirrors go in rings', tray: 'mm', rows: [
    'o.o...\\',
    '..#...*',
    '.......',
    '/...../',
    '>.....o'] },
  { id: 'split', teaches: 'a splitter makes two beams', tray: 'mm', rows: [
    '.*...#.',
    '..o.o..',
    '>...x.o',
    '*.....o',
    '#/../.o'] },
  { id: 'clocks', teaches: 'do not wake the clocks', tray: 'mm', rows: [
    '...o!.v',
    '.*.*#..',
    '!o.o...',
    '.o.o.oX',
    '!..o..\\'] },
  { id: 'several', teaches: 'three locks at once', tray: 'sm', rows: [
    '.o.o./!',
    '..!o..o',
    '*.o..\\.',
    '#X.oo.*',
    '.^..*.o'] },
  { id: 'combo', teaches: 'everything together', tray: 'smm', hard: true, rows: [
    '..*o.v.',
    '.#\\o.o!',
    '#...o.!',
    '.o.o...',
    '.*/....'] },
  { id: 'finale', teaches: 'everything, and more of it', tray: 'smm', hard: true, rows: [
    '!o.o.o.',
    '*..X..*',
    '.o.o./\\',
    '..!..##',
    '.^o*o..'] },
];
/** Fewest moves for each safe without help. Checked by brute force in the tests. */
export const PAR = [1, 3, 4, 5, 6, 6, 6, 8];
