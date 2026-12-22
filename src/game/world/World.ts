import { EventBus } from '../core/Events';
import { Scheduler } from '../core/Scheduler';
import { PICKUPS } from '../config/tuning';
import type { TimedStatEffect } from '../config/tidbits';
import { add, damp, distance, length, lerp, normalize, scale, sub, type Vec2 } from '../core/math';
import { Explosion, type Effect } from './effects';
import type { Pickup } from './Pickup';
import type { Projectile } from './Projectile';
import type { Ship } from './Ship';
import type { Station } from './Station';
import type { Tidbit } from './Tidbit';
import type { Target, Weapon } from './Weapon';

/** A buff or nerf from one tidbit on one ship, with time left (for display). */
export interface ActiveTimedEffect {
  readonly ship: Ship;
  /** The tidbit kind that gave it. */
  readonly from: Tidbit['def'];
  /** Seconds it lasts in total, and how many are left. */
  readonly seconds: number;
  remaining: number;
  /** Each stat change and the seconds left until it's removed. */
  readonly parts: { remove: () => void; remaining: number }[];
}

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
  /** Shot down by the player. */
  tidbitDestroyed: { tidbit: Tidbit };
  /** Reached the end of its lifetime and faded away. */
  tidbitExpired: { tidbit: Tidbit };
  /** A ship flew into it. */
  tidbitContact: { tidbit: Tidbit; ship: Ship };
  /** A reward-style tidbit was picked up by touching it. */
  tidbitConsumed: { tidbit: Tidbit; ship: Ship };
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
  tidbits: Tidbit[] = [];
  /** Buffs and nerfs running on ships. */
  timedEffects: ActiveTimedEffect[] = [];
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

  addTidbit(tidbit: Tidbit): void {
    this.tidbits.push(tidbit);
  }

  update(dt: number): void {
    this.time += dt;
    this.scheduler.update(dt);
    this.updateTimedEffects(dt);
    for (const ship of this.ships) ship.update(dt, this);
    this.separateShips();
    for (const station of this.stations) station.update(dt, this);
    this.updateTidbits(dt);
    for (const ship of this.ships) this.autoFire(ship);
    for (const p of this.projectiles) p.update(dt);
    this.resolveHits();
    this.resolveTidbitContacts();
    this.updatePickups(dt);
    for (const e of this.effects) e.update(dt);

    this.ships = this.ships.filter((s) => s.alive);
    this.projectiles = this.projectiles.filter((p) => p.alive);
    this.effects = this.effects.filter((e) => e.alive);
    this.pickups = this.pickups.filter((p) => p.alive);
    this.tidbits = this.tidbits.filter((t) => t.alive);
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

  /** Closest tidbit that can be shot within `range` units of `of`, if any. */
  nearestTidbit(of: Ship, range: number): Tidbit | null {
    let best: Tidbit | null = null;
    let bestDist = range;
    for (const t of this.tidbits) {
      if (!t.targetable) continue;
      const d = distance(of.pos, t.pos);
      if (d <= bestDist) {
        best = t;
        bestDist = d;
      }
    }
    return best;
  }

  /**
   * What `ship` would shoot at within `range`: the nearest thing of the
   * first kind in its target order that has anything in range. So with
   * ['hostiles', 'tidbits'], an enemy in range always wins over an asteroid.
   */
  findTarget(ship: Ship, range: number): Target | null {
    for (const kind of ship.targetOrder) {
      const found = kind === 'hostiles' ? this.nearestHostile(ship, range) : this.nearestTidbit(ship, range);
      if (found) return found;
    }
    return null;
  }

  /** Each weapon locks on to a target in its range (see findTarget) and fires when reloaded. */
  private autoFire(ship: Ship): void {
    for (const weapon of ship.weapons) {
      weapon.target = ship.active ? this.findTarget(ship, weapon.range) : null;
      if (!weapon.target || !weapon.ready) continue;
      this.projectiles.push(...weapon.fire(ship, weapon.target));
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
        if (!ship.isHitBy(p.pos, p.style.radius)) continue;
        p.alive = false;
        this.damage(ship, p.damage);
        break;
      }
      // Only the player's shots break tidbits; enemy fire passes through.
      if (!p.alive || p.faction !== 'player') continue;
      for (const t of this.tidbits) {
        if (!t.targetable || distance(p.pos, t.pos) > t.radius + p.style.radius) continue;
        p.alive = false;
        this.damageTidbit(t, p.damage);
        break;
      }
    }
  }

  /** Tidbits drift and age; ones that finish fading out are removed. */
  private updateTidbits(dt: number): void {
    for (const t of this.tidbits) {
      if (!t.alive) continue;
      if (t.update(dt)) {
        t.alive = false;
        this.events.emit('tidbitExpired', { tidbit: t });
      }
    }
  }

  private damageTidbit(t: Tidbit, amount: number): void {
    t.health -= amount;
    t.hitFlash = 0.12;
    if (t.health > 0) return;
    t.alive = false;
    this.addEffect(new Explosion(t.pos, '#b8ad9c', t.radius * 2.5));
    this.events.emit('tidbitDestroyed', { tidbit: t });
  }

  /**
   * Ships (with a wallet, i.e. the player) flying into a tidbit. Tidbits are
   * solid: one touching the ship is pushed clear and carried ahead at least
   * as fast as the ship is moving into it, so the ship can't pass through.
   * On impact (at most once per cooldown) it's also shoved away (easing back
   * to its drift), the ship gets nudged back, and whatever the contact config
   * says happens: damage, buffs/nerfs, or being picked up.
   */
  private resolveTidbitContacts(): void {
    for (const t of this.tidbits) {
      const contact = t.def.contact;
      if (!contact || !t.alive || t.fading) continue;
      for (const ship of this.ships) {
        if (!ship.wallet || !ship.active || !ship.isHitBy(t.pos, t.radius)) continue;
        const away = sub(t.pos, ship.pos);
        const n = length(away) > 1e-6 ? normalize(away) : { x: 0, y: 1 };
        if (contact.anchored) {
          // It doesn't budge: put the ship back outside and stop it moving in.
          ship.pos = sub(t.pos, scale(n, ship.radius + t.radius));
          const into = dot(ship.vel, n);
          if (into > 0) ship.vel = sub(ship.vel, scale(n, into));
        } else {
          // Push it clear of the ship, and make sure it isn't closing on the ship.
          t.pos = add(ship.pos, scale(n, ship.radius + t.radius));
          const closing = dot(ship.vel, n) - dot(t.vel, n);
          if (closing > 0) t.knockVel = add(t.knockVel, scale(n, closing));
        }
        if (t.contactCooldown > 0) break;

        t.contactCooldown = contact.cooldown;
        t.knockVel = add(t.knockVel, scale(n, contact.knockback));
        if (contact.bump > 0) ship.vel = add(ship.vel, scale(n, -contact.bump));
        this.events.emit('tidbitContact', { tidbit: t, ship });
        if (contact.effects?.length) this.applyTimedEffects(ship, t, contact.effects);
        if (contact.consume) {
          t.alive = false;
          this.events.emit('tidbitConsumed', { tidbit: t, ship });
        }
        if (contact.damage > 0) this.damage(ship, contact.damage);
        break;
      }
    }
  }

  /**
   * A tidbit's buffs or nerfs, each removed again after its duration. Getting
   * the same kind again while it's running restarts it rather than stacking.
   */
  private applyTimedEffects(ship: Ship, t: Tidbit, effects: readonly TimedStatEffect[]): void {
    const existing = this.timedEffects.find((e) => e.ship === ship && e.from.id === t.def.id);
    if (existing) {
      for (const part of existing.parts) part.remove();
      this.timedEffects = this.timedEffects.filter((e) => e !== existing);
    }
    const source = `tidbit:${t.def.id}`;
    const seconds = Math.max(...effects.map((e) => e.seconds));
    this.timedEffects.push({
      ship,
      from: t.def,
      seconds,
      remaining: seconds,
      parts: effects.map((e) => ({
        remove: ship.stats.addModifier(e.stat, { ...e.modifier, source }),
        remaining: e.seconds,
      })),
    });
  }

  private updateTimedEffects(dt: number): void {
    for (const effect of this.timedEffects) {
      effect.remaining -= dt;
      for (const part of effect.parts) {
        part.remaining -= dt;
        if (part.remaining <= 0) part.remove();
      }
    }
    this.timedEffects = this.timedEffects.filter((e) => e.remaining > 0);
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

const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;

/** Removes the part of a ship's velocity heading along `dir`. */
const cancelToward = (ship: Ship, dir: Vec2): void => {
  const into = ship.vel.x * dir.x + ship.vel.y * dir.y;
  if (into > 0) ship.vel = sub(ship.vel, scale(dir, into));
};
