export interface Vec2 {
  x: number;
  y: number;
}

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Positive modulo: result is always in [0, m). */
export const mod = (v: number, m: number): number => ((v % m) + m) % m;

/**
 * Frame-rate independent smoothing factor for `lerp`: how far to move toward
 * a target this step when closing the gap at `rate` per second.
 */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Signed shortest difference `to - from` between two angles, in (-PI, PI]. */
export const angleDiff = (from: number, to: number): number => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d <= -Math.PI ? d + Math.PI * 2 : d;
};

// --- Vectors (all pure; they never mutate their inputs) ---

export const vec = (x = 0, y = 0): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, s: number): Vec2 => ({ x: a.x * s, y: a.y * s });
export const length = (a: Vec2): number => Math.hypot(a.x, a.y);
export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
export const normalize = (a: Vec2): Vec2 => {
  const l = Math.hypot(a.x, a.y);
  return l > 0 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
};

/**
 * Headings are measured in world space (y up): 0 points along +y ("north"),
 * increasing clockwise toward +x. On screen that is 0 = up, clockwise
 * positive, which matches canvas `rotate()`.
 */
export const headingOf = (dir: Vec2): number => Math.atan2(dir.x, dir.y);
export const fromHeading = (heading: number): Vec2 => ({ x: Math.sin(heading), y: Math.cos(heading) });

export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
