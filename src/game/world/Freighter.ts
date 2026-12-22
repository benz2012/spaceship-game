import type { Vec2 } from '../core/math';
import type { Ship } from './Ship';
import { DockingTracker, type DockableStation } from './Station';
import type { World } from './World';

/**
 * A parked cargo ship that gives out missions. Ships dock by flying into its
 * circle, which opens its sheet (the captain's offer).
 */
export class Freighter implements DockableStation {
  readonly kind = 'freighter';
  private readonly docking = new DockingTracker(this);

  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly pos: Vec2,
    readonly radius: number,
    /** Nose direction (0 = north, clockwise). */
    readonly heading: number,
  ) {}

  get docked(): ReadonlySet<Ship> {
    return this.docking.docked;
  }

  update(_dt: number, world: World): void {
    this.docking.update(world);
  }
}
