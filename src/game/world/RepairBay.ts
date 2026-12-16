import { distance, type Vec2 } from '../core/math';
import { Stats } from '../core/Stats';
import type { Ship } from './Ship';
import type { Station } from './Station';
import type { World } from './World';

let nextBayId = 1;

/** matterPerSecond: transactions per second. healthPerMatter: hull restored per Matter spent. */
export type RepairBayStatKey = 'matterPerSecond' | 'healthPerMatter';

/**
 * Converts Matter into hull for any damaged ship with a wallet inside its
 * circle: one Matter at a time, at `matterPerSecond`. The first unit goes
 * through the moment you arrive so it's obvious the bay is working.
 */
export class RepairBay implements Station {
  readonly kind = 'repairBay';
  readonly stats: Stats<RepairBayStatKey>;
  /** Ships being repaired right now (for visuals). */
  readonly servicing = new Set<Ship>();
  /** Per-ship progress toward the next transaction (1 = due). */
  private readonly progress = new Map<Ship, number>();
  /** Ships currently inside, carrying this bay's braking modifier. */
  private readonly braking = new Set<Ship>();
  private readonly modifierSource = `station:repairBay#${nextBayId++}`;

  constructor(
    readonly pos: Vec2,
    readonly radius: number,
    stats: Readonly<Record<RepairBayStatKey, number>>,
    /** Multiplies the deceleration of ships inside, so they stop rather than overshoot. */
    private readonly decelerationMultiplier = 1,
  ) {
    this.stats = new Stats(stats);
  }

  update(dt: number, world: World): void {
    this.updateBraking(world);
    this.servicing.clear();
    for (const ship of world.ships) {
      if (!this.canService(ship)) {
        this.progress.delete(ship);
        continue;
      }
      this.servicing.add(ship);
      let due = (this.progress.get(ship) ?? 1) + dt * this.stats.get('matterPerSecond');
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

  /**
   * Ships inside coast to a stop faster. Done with a stat modifier that's
   * added on entry and removed on exit, so nothing else needs to know.
   */
  private updateBraking(world: World): void {
    const inside = new Set(world.ships.filter((s) => s.alive && distance(s.pos, this.pos) <= this.radius));
    for (const ship of inside) {
      if (this.braking.has(ship)) continue;
      ship.stats.addModifier('deceleration', { op: 'mul', value: this.decelerationMultiplier, source: this.modifierSource });
      this.braking.add(ship);
    }
    for (const ship of this.braking) {
      if (inside.has(ship)) continue;
      ship.stats.removeSource(this.modifierSource);
      this.braking.delete(ship);
    }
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
