import { distance, type Vec2 } from '../core/math';
import { Stats } from '../core/Stats';
import type { Ship } from './Ship';
import { DockingTracker, type DockableStation } from './Station';
import type { World } from './World';

/** matterPerSecond: transactions per second. healthPerMatter: hull restored per Matter spent. */
export type RepairOutpostStatKey = 'matterPerSecond' | 'healthPerMatter';

/**
 * Converts Matter into hull for any damaged ship with a wallet inside its
 * circle: one Matter at a time, each completing after 1 / matterPerSecond
 * seconds inside. Also dockable, so the player can open its sheet.
 */
export class RepairOutpost implements DockableStation {
  readonly kind = 'repairOutpost';
  readonly stats: Stats<RepairOutpostStatKey>;
  private readonly docking = new DockingTracker(this);
  /** Ships being repaired right now (for visuals). */
  readonly servicing = new Set<Ship>();
  /** Per-ship progress toward the next transaction (1 = due). */
  private readonly progress = new Map<Ship, number>();

  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    readonly pos: Vec2,
    readonly radius: number,
    stats: Readonly<Record<RepairOutpostStatKey, number>>,
  ) {
    this.stats = new Stats(stats);
  }

  update(dt: number, world: World): void {
    this.docking.update(world);
    this.servicing.clear();
    for (const ship of world.ships) {
      if (!this.canService(ship)) {
        this.progress.delete(ship);
        continue;
      }
      this.servicing.add(ship);
      // Each unit converts at the END of its interval, so arriving starts a
      // visible countdown rather than an instant, easy-to-miss transaction.
      let due = (this.progress.get(ship) ?? 0) + dt * this.stats.get('matterPerSecond');
      while (due >= 1 && this.canService(ship)) {
        due -= 1;
        ship.wallet!.trySpend('matter', 1);
        const before = ship.health.current;
        ship.health.heal(this.stats.get('healthPerMatter'));
        world.events.emit('shipRepaired', { ship, station: this, amount: ship.health.current - before });
      }
      this.progress.set(ship, Math.min(due, 1));
    }
  }

  /** 0..1 progress toward a ship's next conversion (for the progress ring). */
  progressOf(ship: Ship): number {
    return this.progress.get(ship) ?? 0;
  }

  private canService(ship: Ship): boolean {
    return (
      ship.alive &&
      ship.wallet !== null &&
      ship.wallet.get('matter') >= 1 &&
      ship.health.current < ship.health.max &&
      distance(ship.pos, this.pos) <= this.radius
    );
  }
}
