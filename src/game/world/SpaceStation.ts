import type { Vec2 } from '../core/math';
import type { Ship } from './Ship';
import { DockingTracker, type DockableStation } from './Station';
import type { Cost } from './Wallet';
import type { World } from './World';

/**
 * A large station ships dock at by flying into its circle. It doesn't do
 * anything to ships itself; it announces docking and undocking so the UI
 * (the station sheet) can react.
 */
export class SpaceStation implements DockableStation {
  readonly kind = 'spaceStation';
  private readonly docking = new DockingTracker(this);

  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly pos: Vec2,
    readonly radius: number,
    /** Price of the docking license that unlocks this station's services. */
    readonly licenseCost: Cost,
  ) {}

  /** Ships with a wallet currently inside. */
  get docked(): ReadonlySet<Ship> {
    return this.docking.docked;
  }

  update(_dt: number, world: World): void {
    this.docking.update(world);
  }
}
