import { add, normalize, scale, sub, type Vec2 } from '../core/math';

/** A corner of a route and how wide the lane is there (full width, units). */
export interface RoutePoint {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

/** Where a position sits relative to a route. */
export interface RouteProjection {
  /** Distance along the route to the nearest centerline point, units. */
  readonly along: number;
  /** Distance from the centerline, units. */
  readonly offset: number;
  /** Half the lane's width at that point. */
  readonly halfWidth: number;
  /** The nearest centerline point. */
  readonly closest: Vec2;
}

/**
 * A lane through space: a polyline whose width can change from corner to
 * corner (it narrows into gates). Things along it are placed by distance
 * along the route and a sideways fraction of the lane's half-width, so a
 * route can be redrawn without re-placing everything by hand.
 */
export class Route {
  /** Distance along the route at each point. */
  private readonly cumulative: number[] = [0];
  readonly length: number;

  readonly points: readonly RoutePoint[];

  /**
   * @param corners the route's corners as authored.
   * @param cornerRadius > 0 rounds each corner into a smooth curve (a
   *   quadratic Bézier reaching this far along each side), so a lane bends
   *   instead of kinking.
   */
  constructor(corners: readonly RoutePoint[], cornerRadius = 0) {
    this.points = cornerRadius > 0 ? roundCorners(corners, cornerRadius) : corners;
    const points = this.points;
    for (let i = 1; i < points.length; i++)
      this.cumulative.push(this.cumulative[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    this.length = this.cumulative[this.cumulative.length - 1];
  }

  get start(): Vec2 {
    return this.points[0];
  }

  get end(): Vec2 {
    return this.points[this.points.length - 1];
  }

  /** The segment containing distance `along`, and how far into it (0..1). */
  private locate(along: number): { i: number; t: number } {
    const s = Math.max(0, Math.min(this.length, along));
    let i = 0;
    while (i < this.points.length - 2 && this.cumulative[i + 1] < s) i++;
    const segment = this.cumulative[i + 1] - this.cumulative[i];
    return { i, t: segment > 0 ? (s - this.cumulative[i]) / segment : 0 };
  }

  /** Unit direction of travel at distance `along`. */
  directionAt(along: number): Vec2 {
    const { i } = this.locate(along);
    return normalize(sub(this.points[i + 1], this.points[i]));
  }

  halfWidthAt(along: number): number {
    const { i, t } = this.locate(along);
    return (this.points[i].width + (this.points[i + 1].width - this.points[i].width) * t) / 2;
  }

  /**
   * A point `along` the route; `side` moves it sideways as a fraction of the
   * half-width there: +1 is the right-hand edge (facing along the route),
   * -1 the left, and beyond ±1 is outside the lane.
   */
  at(along: number, side = 0): Vec2 {
    const { i, t } = this.locate(along);
    const a = this.points[i];
    const b = this.points[i + 1];
    const center = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    return add(center, scale(rightOf(this.directionAt(along)), side * this.halfWidthAt(along)));
  }

  /**
   * The lane where it crosses height `y`, for routes that only ever head
   * north: its center x and how far it extends either side horizontally
   * (wider than the half-width where the lane runs at a slant).
   */
  crossing(y: number): { centerX: number; halfX: number } {
    const pts = this.points;
    if (y <= pts[0].y) return { centerX: pts[0].x, halfX: pts[0].width / 2 };
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (y > b.y) continue;
      const t = b.y > a.y ? (y - a.y) / (b.y - a.y) : 0;
      const dir = normalize(sub(b, a));
      const width = a.width + (b.width - a.width) * t;
      return { centerX: a.x + (b.x - a.x) * t, halfX: width / 2 / Math.max(0.3, dir.y) };
    }
    const last = pts[pts.length - 1];
    return { centerX: last.x, halfX: last.width / 2 };
  }

  /** Whether every stretch heads north (y increasing), as route controls need. */
  get headsNorth(): boolean {
    return this.points.every((p, i) => i === 0 || p.y > this.points[i - 1].y);
  }

  /** Where `p` is relative to the route: nearest centerline point, how far off it, how wide the lane is there. */
  project(p: Vec2): RouteProjection {
    let best: RouteProjection | null = null;
    for (let i = 0; i < this.points.length - 1; i++) {
      const a = this.points[i];
      const b = this.points[i + 1];
      const ab = sub(b, a);
      const len2 = ab.x * ab.x + ab.y * ab.y;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / len2)) : 0;
      const closest = { x: a.x + ab.x * t, y: a.y + ab.y * t };
      const offset = Math.hypot(p.x - closest.x, p.y - closest.y);
      if (best && offset >= best.offset) continue;
      best = {
        along: this.cumulative[i] + Math.sqrt(len2) * t,
        offset,
        halfWidth: (a.width + (b.width - a.width) * t) / 2,
        closest,
      };
    }
    return best!;
  }

  /**
   * The lane's two edges as polylines (mitered at corners), for drawing:
   * right edge first, then left, both in travel order.
   */
  edges(): { right: Vec2[]; left: Vec2[] } {
    const right: Vec2[] = [];
    const left: Vec2[] = [];
    const n = this.points.length;
    for (let i = 0; i < n; i++) {
      const p = this.points[i];
      const before = i > 0 ? rightOf(normalize(sub(p, this.points[i - 1]))) : null;
      const after = i < n - 1 ? rightOf(normalize(sub(this.points[i + 1], p))) : null;
      let normal = before && after ? normalize(add(before, after)) : (before ?? after)!;
      // Miter: push the corner out so the edge stays parallel on both sides.
      const along = after ?? before!;
      const cos = normal.x * along.x + normal.y * along.y;
      const h = (p.width / 2) / Math.max(0.5, cos);
      normal = scale(normal, h);
      right.push(add(p, normal));
      left.push(sub(p, normal));
    }
    return { right, left };
  }
}

/** Replaces each inner corner with a sampled quadratic Bézier curve (width blended along it). */
const roundCorners = (pts: readonly RoutePoint[], radius: number): RoutePoint[] => {
  if (pts.length < 3) return [...pts];
  const out: RoutePoint[] = [pts[0]];
  const steps = 10;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1];
    const p = pts[i];
    const b = pts[i + 1];
    const lenIn = Math.hypot(p.x - a.x, p.y - a.y);
    const lenOut = Math.hypot(b.x - p.x, b.y - p.y);
    const r = Math.min(radius, lenIn / 2, lenOut / 2);
    const s = { x: p.x + ((a.x - p.x) * r) / lenIn, y: p.y + ((a.y - p.y) * r) / lenIn, width: p.width + ((a.width - p.width) * r) / lenIn };
    const e = { x: p.x + ((b.x - p.x) * r) / lenOut, y: p.y + ((b.y - p.y) * r) / lenOut, width: p.width + ((b.width - p.width) * r) / lenOut };
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({
        x: u * u * s.x + 2 * u * t * p.x + t * t * e.x,
        y: u * u * s.y + 2 * u * t * p.y + t * t * e.y,
        width: u * u * s.width + 2 * u * t * p.width + t * t * e.width,
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
};

/** The right-hand normal of a direction (world y up). */
export const rightOf = (d: Vec2): Vec2 => ({ x: d.y, y: -d.x });
