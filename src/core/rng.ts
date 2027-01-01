/** Small seeded generator (mulberry32). All gameplay and effects randomness goes through one of these. */
export class Rng {
  private s: number;
  constructor(seed = 1) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, bInclusive: number): number { return Math.floor(this.range(a, bInclusive + 1)); }
  sign(): number { return this.next() < 0.5 ? -1 : 1; }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]; }
  shuffle<T>(list: T[]): T[] {
    for (let i = list.length - 1; i > 0; i--) { const j = this.int(0, i); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  fork(): Rng { return new Rng(Math.floor(this.next() * 4294967296)); }
}

/** Deals lines without repeating until the bag is empty. Keeps jokes fresh. */
export class Bag<T> {
  private left: T[] = [];
  private last: T | undefined;
  constructor(private readonly items: readonly T[], private readonly rng: Rng) {}
  draw(): T {
    if (!this.left.length) {
      this.left = this.rng.shuffle([...this.items]);
      if (this.left.length > 1 && this.left[this.left.length - 1] === this.last) this.left.reverse();
    }
    return (this.last = this.left.pop()!);
  }
}
