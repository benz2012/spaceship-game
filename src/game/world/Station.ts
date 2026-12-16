import type { Vec2 } from '../core/math';
import type { World } from './World';

/**
 * A fixed structure in the world that ships interact with by flying into its
 * radius (repair bays now; shops, refineries, docks later).
 */
export interface Station {
  /** Discriminant so renderers can pick how to draw each kind. */
  readonly kind: string;
  readonly pos: Vec2;
  /** Service area, world units. */
  readonly radius: number;
  update(dt: number, world: World): void;
}
