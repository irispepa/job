/** One step of a scene: a pause in seconds (a tap hurries it), `{ hold }` seconds that will not be hurried, or a condition to wait for. */
export type Beat = number | { hold: number } | (() => boolean);
export type Scene = Generator<Beat, void, void>;

/** Runs scenes written as generators, on game time, so stepping frame by frame always plays the same. */
export class Script {
  private scene: Scene | null = null; private left = 0; private firm = false; private test: (() => boolean) | null = null;
  private side: Array<{ s: Scene; left: number; test: (() => boolean) | null }> = [];
  /** Start a scene, dropping whatever was running. */
  run(scene: Scene): void { this.scene = scene; this.side = []; this.take(); }
  /** Something small alongside the main scene. */
  also(scene: Scene): void { const e = { s: scene, left: 0, test: null as (() => boolean) | null }; this.side.push(e); this.turn(e); }
  hurry(): boolean { if (!this.scene || this.firm || this.test) return false; this.left = 0; return true; }
  stop(): void { this.scene = null; this.side = []; }
  get running(): boolean { return !!this.scene; }
  private take(): void {
    const s = this.scene, r = s?.next(); if (!r || this.scene !== s) return; if (r.done) { this.scene = null; return; } const b = r.value;
    this.test = typeof b === 'function' ? b : null; this.firm = typeof b === 'object'; this.left = typeof b === 'number' ? b : typeof b === 'object' ? b.hold : 0;
  }
  private turn(e: { s: Scene; left: number; test: (() => boolean) | null }): void { const r = e.s.next(); if (r.done) { this.side = this.side.filter((x) => x !== e); return; } const b = r.value; e.test = typeof b === 'function' ? b : null; e.left = typeof b === 'number' ? b : typeof b === 'object' ? b.hold : 0; }
  update(dt: number): void {
    if (this.scene) { if (this.test) { if (this.test()) { this.test = null; this.take(); } } else if ((this.left -= dt) <= 0) this.take(); }
    for (const e of [...this.side]) { if (!this.side.includes(e)) continue; if (e.test) { if (e.test()) this.turn(e); } else if ((e.left -= dt) <= 0) this.turn(e); }
  }
}
