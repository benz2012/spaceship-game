import { distance, type Vec2 } from '../core/math';
import type { Ship } from './Ship';
import type { Cost } from './Wallet';
import type { Station } from './Station';
import type { World } from './World';

/**
 * A large station ships dock at by flying into its circle. It doesn't do
 * anything to ships itself; it announces docking and undocking so the UI
 * (the station sheet) can react.
 */
export class SpaceStation implements Station {
  readonly kind = 'spaceStation';
  /** Ships with a wallet currently inside. */
  readonly docked = new Set<Ship>();

  constructor(
    /** Stable key for things tied to this station, e.g. docking licenses. */
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly pos: Vec2,
    readonly radius: number,
    /** Price of the docking license that unlocks this station's services. */
    readonly licenseCost: Cost,
  ) {}

  update(_dt: number, world: World): void {
    const inside = new Set(
      world.ships.filter((s) => s.alive && s.wallet !== null && distance(s.pos, this.pos) <= this.radius),
    );
    for (const ship of inside) {
      if (this.docked.has(ship)) continue;
      this.docked.add(ship);
      world.events.emit('shipDocked', { ship, station: this });
    }
    for (const ship of this.docked) {
      if (inside.has(ship)) continue;
      this.docked.delete(ship);
      world.events.emit('shipUndocked', { ship, station: this });
    }
  }
}
