import { distance, type Vec2 } from '../core/math';
import type { Ship } from './Ship';
import type { World } from './World';

/**
 * A fixed structure in the world that ships interact with by flying into its
 * radius (repair outposts, space stations; shops, refineries later).
 */
export interface Station {
  /** Discriminant so renderers can pick how to draw each kind. */
  readonly kind: string;
  readonly pos: Vec2;
  /** Service area, world units. */
  readonly radius: number;
  /** Kept off the minimap until the player has been near it (or a mission points there). */
  readonly hiddenUntilFound?: boolean;
  update(dt: number, world: World): void;
}

/** A station the player can dock at: it has a name and opens a sheet. */
export interface DockableStation extends Station {
  /** Stable key for things tied to this station, e.g. docking licenses. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
}

export const isDockable = (station: Station): station is DockableStation =>
  typeof (station as Partial<DockableStation>).id === 'string';

/**
 * Tracks which ships (those with a wallet) are inside a station's circle and
 * emits shipDocked / shipUndocked as they enter and leave.
 */
export class DockingTracker {
  readonly docked = new Set<Ship>();

  constructor(private readonly station: Station) {}

  update(world: World): void {
    const { pos, radius } = this.station;
    const inside = new Set(world.ships.filter((s) => s.alive && s.wallet !== null && distance(s.pos, pos) <= radius));
    for (const ship of inside) {
      if (this.docked.has(ship)) continue;
      this.docked.add(ship);
      world.events.emit('shipDocked', { ship, station: this.station });
    }
    for (const ship of this.docked) {
      if (inside.has(ship)) continue;
      this.docked.delete(ship);
      world.events.emit('shipUndocked', { ship, station: this.station });
    }
  }
}
