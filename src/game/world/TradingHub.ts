import type { Vec2 } from '../core/math';
import type { Ship } from './Ship';
import { DockingTracker, type DockableStation } from './Station';
import type { World } from './World';

/** A large trading station. For now it's a place to dock and deliver to. */
export class TradingHub implements DockableStation {
  readonly kind = 'tradingHub';
  readonly hiddenUntilFound = true;
  private readonly docking = new DockingTracker(this);

  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly pos: Vec2,
    readonly radius: number,
  ) {}

  get docked(): ReadonlySet<Ship> {
    return this.docking.docked;
  }

  update(_dt: number, world: World): void {
    this.docking.update(world);
  }
}
