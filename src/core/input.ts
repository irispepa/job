import * as THREE from 'three';

export interface Touch {
  id: number;
  /** CSS pixels from the top left of the game area. */
  x: number; y: number;
  startX: number; startY: number;
  /** Movement since the last fixed step. */
  dx: number; dy: number;
  /** Steps since it landed. */
  age: number;
  /** Largest distance from the start so far. */
  travel: number;
  /** Free tag for whichever control has claimed this finger. */
  owner: string | null;
  /** Set on `up` when the system took the finger away (a call, a pause, an edge swipe) rather than the player lifting it. */
  cancelled: boolean;
}
type Handler = (t: Touch) => void;
const TAP_TRAVEL = 12, TAP_STEPS = 24;

/** Multi-touch over the canvas. Mouse works too, for development. DOM buttons sit above and never leak through. */
export class Input {
  readonly touches = new Map<number, Touch>();
  enabled = true;
  private handlers = { down: new Set<Handler>(), move: new Set<Handler>(), up: new Set<Handler>(), tap: new Set<Handler>() };

  constructor(private readonly el: HTMLElement) {
    el.addEventListener('pointerdown', (e) => { if (e.button > 0) return; const p = this.local(e); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.down(e.pointerId, p.x, p.y); });
    el.addEventListener('pointermove', (e) => { const p = this.local(e); this.move(e.pointerId, p.x, p.y); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, (e) => this.up(e.pointerId, n !== 'pointerup'));
  }
  private local(e: PointerEvent): { x: number; y: number } { const b = this.el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  get width(): number { return this.el.clientWidth; }
  get height(): number { return this.el.clientHeight; }

  // Public so bots can press the same buttons a thumb does.
  down(id: number, x: number, y: number): void {
    if (!this.enabled) return;
    const t: Touch = { id, x, y, startX: x, startY: y, dx: 0, dy: 0, age: 0, travel: 0, owner: null, cancelled: false };
    this.touches.set(id, t); this.emit('down', t);
  }
  move(id: number, x: number, y: number): void {
    const t = this.touches.get(id); if (!t) return;
    t.dx += x - t.x; t.dy += y - t.y; t.x = x; t.y = y;
    t.travel = Math.max(t.travel, Math.hypot(x - t.startX, y - t.startY));
    this.emit('move', t);
  }
  up(id: number, cancelled = false): void {
    const t = this.touches.get(id); if (!t) return;
    this.touches.delete(id); t.cancelled = cancelled; this.emit('up', t);
    if (!cancelled && t.travel < TAP_TRAVEL && t.age < TAP_STEPS) this.emit('tap', t);
  }
  tap(x: number, y: number): void { this.down(-99, x, y); this.up(-99); }

  on(type: keyof Input['handlers'], fn: Handler): () => void { this.handlers[type].add(fn); return () => this.handlers[type].delete(fn); }
  private emit(type: keyof Input['handlers'], t: Touch): void { for (const h of [...this.handlers[type]]) h(t); }
  /** End of a fixed step. */
  endStep(): void { for (const t of this.touches.values()) { t.dx = 0; t.dy = 0; t.age++; } }
  releaseAll(): void { for (const id of [...this.touches.keys()]) this.up(id, true); }
  reset(): void { this.touches.clear(); for (const s of Object.values(this.handlers)) s.clear(); }

  /** Normalised device coordinates for raycasting. */
  ndc(t: { x: number; y: number }, out = new THREE.Vector2()): THREE.Vector2 { return out.set((t.x / this.width) * 2 - 1, 1 - (t.y / this.height) * 2); }
}

/** A floating thumb stick: lands wherever the thumb does, inside its zone. */
export class Stick {
  x = 0; y = 0; touch: Touch | null = null;
  private offs: Array<() => void>;
  constructor(input: Input, private readonly name: string, inZone: (x: number, y: number) => boolean, private readonly radius = 52) {
    this.offs = [
      input.on('down', (t) => { if (!this.touch && !t.owner && inZone(t.x, t.y)) { t.owner = this.name; this.touch = t; } }),
      input.on('up', (t) => { if (t === this.touch) { this.touch = null; this.x = this.y = 0; } }),
    ];
  }
  update(): void {
    const t = this.touch; if (!t) return;
    let dx = t.x - t.startX, dy = t.y - t.startY; const d = Math.hypot(dx, dy);
    if (d > this.radius) { // drag the base along so reversing is instant
      t.startX = t.x - (dx / d) * this.radius; t.startY = t.y - (dy / d) * this.radius; dx = t.x - t.startX; dy = t.y - t.startY;
    }
    const m = Math.min(1, Math.hypot(dx, dy) / this.radius), dead = 0.12, k = m < dead ? 0 : (m - dead) / (1 - dead) / Math.max(m, 1e-4);
    this.x = (dx / this.radius) * k; this.y = (dy / this.radius) * k;
  }
  dispose(): void { this.offs.forEach((f) => f()); }
}
