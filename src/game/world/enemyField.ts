import { distance, fromHeading, scale, type Vec2 } from '../core/math';
import { randRange, seededRng } from '../core/rng';

export interface RingFieldOptions {
  /** Ring bounds around the origin, in world units. */
  readonly innerRadius: number;
  readonly outerRadius: number;
  /** No two positions are closer than this. */
  readonly minSpacing: number;
  /** Same seed → same layout. */
  readonly seed: number;
  /** Placement attempts; more = denser, closer to fully packed. */
  readonly attempts?: number;
}

/**
 * Scatters positions across a ring by "dart throwing": random candidates are
 * kept only if they're at least `minSpacing` from every kept one. With enough
 * attempts the ring fills up, so each point's nearest neighbour ends up
 * between minSpacing and roughly 2 × minSpacing away.
 */
export const ringField = (o: RingFieldOptions): Vec2[] => {
  const rng = seededRng(o.seed);
  const points: Vec2[] = [];
  const attempts = o.attempts ?? 3000;
  for (let i = 0; i < attempts; i++) {
    // sqrt makes points uniform by area rather than bunched at the inner edge.
    const r = Math.sqrt(randRange(rng, o.innerRadius ** 2, o.outerRadius ** 2));
    const p = scale(fromHeading(rng() * Math.PI * 2), r);
    if (points.every((q) => distance(p, q) >= o.minSpacing)) points.push(p);
  }
  return points;
};
