import { EventBus } from '../core/Events';
import { Scheduler } from '../core/Scheduler';
import { PICKUPS } from '../config/tuning';
import { add, damp, distance, lerp, normalize, scale, sub, type Vec2 } from '../core/math';
import { Explosion, type Effect } from './effects';
import type { Pickup } from './Pickup';
import type { Projectile } from './Projectile';
import type { Ship } from './Ship';
import type { Station } from './Station';
import type { Weapon } from './Weapon';

export interface WorldEvents {
  weaponFired: { ship: Ship; weapon: Weapon };
  shipDamaged: { ship: Ship; amount: number };
  /**
   * Emitted when a ship's health hits zero, after it's marked dead. A
   * listener may revive it (e.g. `ship.respawn(...)`) before the World
   * removes dead ships at the end of the step.
   */
  shipDestroyed: { ship: Ship };
  pickupCollected: { ship: Ship; pickup: Pickup };
  shipRepaired: { ship: Ship; station: Station; amount: number };
  shipDocked: { ship: Ship; station: Station };
  shipUndocked: { ship: Ship; station: Station };
}

/**
 * Everything that exists in the game world, plus the systems that make
 * them interact: auto-fire, projectile hits, death and cleanup.
 */
export class World {
  readonly events = new EventBus<WorldEvents>();
  /** Delayed actions in game time, e.g. enemy respawns. */
  readonly scheduler = new Scheduler();
  ships: Ship[] = [];
  projectiles: Projectile[] = [];
  effects: Effect[] = [];
  pickups: Pickup[] = [];
  stations: Station[] = [];
  /** Seconds simulated so far; handy for animation. */
  time = 0;

  addShip(ship: Ship): void {
    this.ships.push(ship);
  }

  addEffect(effect: Effect): void {
    this.effects.push(effect);
  }

  addStation(station: Station): void {
    this.stations.push(station);
  }

  addPickup(pickup: Pickup): void {
    this.pickups.push(pickup);
  }

  update(dt: number): void {
    this.time += dt;
    this.scheduler.update(dt);
    for (const ship of this.ships) ship.update(dt, this);
    this.separateShips();
    for (const station of this.stations) station.update(dt, this);
    for (const ship of this.ships) this.autoFire(ship);
    for (const p of this.projectiles) p.update(dt);
    this.resolveHits();
    this.updatePickups(dt);
    for (const e of this.effects) e.update(dt);

    this.ships = this.ships.filter((s) => s.alive);
    this.projectiles = this.projectiles.filter((p) => p.alive);
    this.effects = this.effects.filter((e) => e.alive);
    this.pickups = this.pickups.filter((p) => p.alive);
  }

  /** Closest active ship of another faction within `range` units, if any. */
  nearestHostile(of: Ship, range: number): Ship | null {
    let best: Ship | null = null;
    let bestDist = range;
    for (const other of this.ships) {
      if (other.faction === of.faction || !other.active) continue;
      const d = distance(of.pos, other.pos);
      if (d <= bestDist) {
        best = other;
        bestDist = d;
      }
    }
    return best;
  }

  /** Each weapon locks on to the nearest hostile in its range and fires when reloaded. */
  private autoFire(ship: Ship): void {
    for (const weapon of ship.weapons) {
      weapon.target = ship.active ? this.nearestHostile(ship, weapon.range) : null;
      if (!weapon.target || !weapon.ready) continue;
      this.projectiles.push(...weapon.fire(ship, weapon.target.pos));
      this.events.emit('weaponFired', { ship, weapon });
    }
  }

  /**
   * Ships are solid: push overlapping pairs apart. Ships that can't move
   * (maxSpeed 0) stay put and the other takes the whole push. Velocity into
   * the other ship is cancelled so it slides along instead of sticking.
   */
  private separateShips(): void {
    for (let i = 0; i < this.ships.length; i++) {
      for (let j = i + 1; j < this.ships.length; j++) {
        const a = this.ships[i];
        const b = this.ships[j];
        const d = distance(a.pos, b.pos);
        const overlap = a.radius + b.radius - d;
        if (overlap <= 0 || d === 0) continue;
        const n = scale(sub(b.pos, a.pos), 1 / d); // a → b
        const aMoves = a.stats.get('maxSpeed') > 0;
        const bMoves = b.stats.get('maxSpeed') > 0;
        if (!aMoves && !bMoves) continue;
        const aShare = aMoves && bMoves ? 0.5 : aMoves ? 1 : 0;
        a.pos = add(a.pos, scale(n, -overlap * aShare));
        b.pos = add(b.pos, scale(n, overlap * (1 - aShare)));
        cancelToward(a, n);
        cancelToward(b, scale(n, -1));
      }
    }
  }

  /**
   * Pickups drift and slow down, until a ship with a wallet comes within its
   * magnet range; then they're pulled in and collected on contact.
   */
  private updatePickups(dt: number): void {
    for (const p of this.pickups) {
      p.age += dt;
      const collector = p.age >= PICKUPS.collectDelay ? this.nearestCollector(p) : null;
      if (collector) {
        const pull = scale(normalize(sub(collector.pos, p.pos)), PICKUPS.magnetPullSpeed);
        const t = damp(10, dt);
        p.vel = { x: lerp(p.vel.x, pull.x, t), y: lerp(p.vel.y, pull.y, t) };
      } else {
        p.vel = scale(p.vel, Math.exp(-PICKUPS.drag * dt));
      }
      p.pos = add(p.pos, scale(p.vel, dt));

      if (collector && distance(p.pos, collector.pos) <= collector.radius + p.radius) {
        collector.wallet!.add(p.currency, p.amount);
        p.alive = false;
        this.events.emit('pickupCollected', { ship: collector, pickup: p });
      }
    }
  }

  /** Closest living ship with a wallet whose body + magnet range reaches the pickup. */
  private nearestCollector(p: Pickup): Ship | null {
    let best: Ship | null = null;
    let bestDist = Infinity;
    for (const ship of this.ships) {
      if (!ship.wallet || !ship.alive) continue;
      const d = distance(p.pos, ship.pos);
      if (d <= ship.radius + p.radius + ship.stats.get('magnetRange') && d < bestDist) {
        best = ship;
        bestDist = d;
      }
    }
    return best;
  }

  private resolveHits(): void {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      for (const ship of this.ships) {
        if (ship.faction === p.faction || !ship.active) continue;
        if (distance(p.pos, ship.pos) > ship.radius + p.style.radius) continue;
        p.alive = false;
        this.damage(ship, p.damage);
        break;
      }
    }
  }

  private damage(ship: Ship, amount: number): void {
    const dealt = ship.health.damage(amount);
    ship.hitFlash = 0.12;
    this.events.emit('shipDamaged', { ship, amount: dealt });
    if (!ship.health.depleted) return;
    ship.alive = false;
    this.addEffect(new Explosion(ship.pos, ship.faction === 'player' ? '#7fd8ff' : '#ff5a6e', ship.radius * 2.5));
    this.events.emit('shipDestroyed', { ship });
  }
}

/** Removes the part of a ship's velocity heading along `dir`. */
const cancelToward = (ship: Ship, dir: Vec2): void => {
  const into = ship.vel.x * dir.x + ship.vel.y * dir.y;
  if (into > 0) ship.vel = sub(ship.vel, scale(dir, into));
};
