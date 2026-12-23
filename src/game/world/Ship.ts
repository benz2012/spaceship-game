import { distanceToPolygon } from '../core/geometry';
import { Health } from '../core/Health';
import { add, angleDiff, clamp, damp, fromHeading, headingOf, length, lerp, scale, vec, type Vec2 } from '../core/math';
import { Stats } from '../core/Stats';
import type { Hull } from '../render/hulls';
import type { LootTable } from './loot';
import type { Wallet } from './Wallet';
import type { Weapon } from './Weapon';
import type { World } from './World';

export type Faction = 'player' | 'hostile';

/** Kinds of things a ship's weapons will lock on to, in priority order. */
export type TargetKind = 'hostiles' | 'tidbits';

/**
 * maxHealth: hit points. maxSpeed: units/s. accelerationTime: seconds from a
 * standstill to top speed at full throttle (speed climbs at a steady rate;
 * 0 = instant). deceleration: how quickly speed eases off when the stick is
 * released or asks to slow down (per second). turnRate: how quickly the nose swings toward its desired heading.
 * turnRadius: radius (units) of the tightest circle the ship can fly at top
 * speed; slower ships turn tighter. 0 = turns instantly.
 * magnetRange: extra reach (units, beyond touching) at which pickups get pulled in.
 */
export type ShipStatKey =
  | 'maxHealth'
  | 'maxSpeed'
  | 'accelerationTime'
  | 'deceleration'
  | 'turnRate'
  | 'turnRadius'
  | 'magnetRange';

/**
 * Decides what a ship wants to do each step by setting `throttle` and
 * `desiredHeading`. Swap controllers to change behaviour (player input,
 * stationary turret, patrol AI, ...) without changing Ship.
 */
export interface ShipController {
  update(ship: Ship, dt: number, world: World): void;
}

export interface ShipOptions {
  /** Blueprint id, e.g. 'sentry'; identifies the kind of ship (kill tracking, collection log). */
  readonly type: string;
  /** Display name shown above the ship up close; null for none. */
  readonly name?: string | null;
  readonly faction: Faction;
  readonly stats: Readonly<Record<ShipStatKey, number>>;
  /** Collision radius in world units. */
  readonly radius: number;
  readonly hull: Hull;
  readonly controller: ShipController;
  readonly weapons: Weapon[];
  readonly position: Vec2;
  /** Ships with a wallet collect pickups into it. */
  readonly wallet?: Wallet;
  readonly loot?: LootTable;
  /** Seconds after destruction until it returns to its starting position; null = never. */
  readonly respawnSeconds?: number | null;
  /** What its weapons lock on to, most important first. Default: hostiles only. */
  readonly targetOrder?: readonly TargetKind[];
}

let nextId = 1;

/**
 * Any ship, player or enemy. What makes ships differ is composed in:
 * stats (data), controller (behaviour), weapons (equipment) and hull (looks).
 */
export class Ship {
  readonly id = nextId++;
  readonly type: string;
  readonly name: string | null;
  readonly faction: Faction;
  readonly stats: Stats<ShipStatKey>;
  readonly health: Health;
  readonly radius: number;
  hull: Hull;
  /** Swappable at runtime, e.g. a mission takes over steering. */
  controller: ShipController;
  weapons: Weapon[];
  readonly wallet: Wallet | null;
  readonly loot: LootTable;
  readonly respawnSeconds: number | null;
  readonly targetOrder: readonly TargetKind[];
  /** Where the ship first appeared; enemies respawn here. */
  readonly home: Vec2;

  /** World position and velocity, in units and units/s. */
  pos: Vec2;
  vel: Vec2 = vec();
  heading = 0;

  /** Set by the controller: desired movement, length 0..1, in world space. */
  throttle: Vec2 = vec();
  /** Set by the controller: heading to turn toward, or null to hold course. */
  desiredHeading: number | null = null;
  /**
   * Set by the controller: it sets `vel` itself each step (e.g. flying a
   * mission route), so the usual throttle-and-turn-radius movement is skipped.
   */
  directDrive = false;

  alive = true;
  /** Seconds left frozen: no control, no firing, can't be hurt. */
  frozenFor = 0;

  // Presentation state read by the hull renderer.
  /** Visual bank (radians) while turning. */
  tilt = 0;
  /** Smoothed engine power 0..1. */
  thrust = 0;
  /** Seconds of white hit-flash remaining. */
  hitFlash = 0;
  /** Seconds this ship has existed; handy for animation. */
  age = 0;

  constructor(options: ShipOptions) {
    this.type = options.type;
    this.name = options.name ?? null;
    this.faction = options.faction;
    this.stats = new Stats(options.stats);
    this.health = new Health(() => this.stats.get('maxHealth'));
    this.radius = options.radius;
    this.hull = options.hull;
    this.controller = options.controller;
    this.weapons = options.weapons;
    this.wallet = options.wallet ?? null;
    this.loot = options.loot ?? {};
    this.respawnSeconds = options.respawnSeconds ?? null;
    this.targetOrder = options.targetOrder ?? ['hostiles'];
    this.home = { ...options.position };
    this.pos = { ...options.position };
  }

  get frozen(): boolean {
    return this.frozenFor > 0;
  }

  /** Whether the ship can steer, fire, and be targeted or damaged. */
  get active(): boolean {
    return this.alive && !this.frozen;
  }

  /** Speed as a fraction of max, as a vector (for camera lead etc.). */
  get normalizedVelocity(): Vec2 {
    const max = this.stats.get('maxSpeed');
    return max > 0 ? scale(this.vel, 1 / max) : vec();
  }

  update(dt: number, world: World): void {
    this.age += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    for (const weapon of this.weapons) weapon.update(dt);

    if (this.frozen) {
      this.frozenFor = Math.max(0, this.frozenFor - dt);
      this.throttle = vec();
      this.desiredHeading = null;
    } else {
      this.controller.update(this, dt, world);
    }

    this.move(dt);
  }

  /** Puts the ship back at `position` with `health` hull, frozen for `freezeSeconds`. */
  respawn(position: Vec2, freezeSeconds: number, health: number): void {
    this.alive = true;
    this.pos = { ...position };
    this.vel = vec();
    this.heading = 0;
    this.tilt = 0;
    this.thrust = 0;
    this.health.set(health);
    this.frozenFor = freezeSeconds;
    for (const weapon of this.weapons) weapon.reset();
  }

  /**
   * Whether a shot of radius `r` at world point `p` touches this ship: its
   * hull's outline if it has one (following heading and bank), else its circle.
   */
  isHitBy(p: Vec2, r: number): boolean {
    const shape = this.hull.hitShape;
    const dx = p.x - this.pos.x;
    const dy = p.y - this.pos.y;
    if (!shape) return Math.hypot(dx, dy) <= this.radius + r;
    if (Math.hypot(dx, dy) > this.radius * 2 + r) return false; // cheap reject
    // World (y up) → screen-like (y down) → the hull's drawing frame.
    const sx = dx;
    const sy = -dy;
    const c = Math.cos(this.heading);
    const s = Math.sin(this.heading);
    const local = { x: (sx * c + sy * s) / Math.cos(this.tilt), y: -sx * s + sy * c };
    return distanceToPolygon(local, shape) <= r;
  }

  private move(dt: number): void {
    if (this.directDrive && !this.frozen) {
      this.pos = add(this.pos, scale(this.vel, dt));
      this.thrust = lerp(this.thrust, length(this.vel) > 0.1 ? 1 : 0, damp(12, dt));
      this.turnNose(dt);
      return;
    }
    const amp = length(this.throttle);
    const maxSpeed = this.stats.get('maxSpeed');
    let speed = length(this.vel);
    let direction = speed > 0 ? headingOf(this.vel) : 0;
    let targetSpeed = amp * maxSpeed;

    if (amp > 0) {
      const want = headingOf(this.throttle);
      if (speed < 0.05) {
        direction = want; // from (nearly) rest, set off in any direction
      } else {
        // Swing the direction of travel toward the stick, no faster than
        // the turn radius allows: angular rate = top speed / radius.
        const diff = angleDiff(direction, want);
        const radius = this.stats.get('turnRadius');
        const maxTurn = radius > 0 ? (maxSpeed / radius) * dt : Math.PI;
        direction += clamp(diff, -maxTurn, maxTurn);
        // Asking to go backwards also brakes, from full speed at a 90° turn
        // to a full stop when reversing, so U-turns don't need a huge loop.
        const away = Math.abs(diff) - Math.PI / 2;
        if (away > 0) targetSpeed *= Math.cos(away);
      }
    }
    if (speed < targetSpeed) {
      // Speeding up: a steady climb, so accelerationTime is exactly the time
      // from a standstill to top speed.
      const time = this.stats.get('accelerationTime');
      speed = time > 0 ? Math.min(targetSpeed, speed + (maxSpeed / time) * dt) : targetSpeed;
    } else {
      // Slowing down (stick released, eased off, or turning back): ease off.
      speed = lerp(speed, targetSpeed, damp(this.stats.get('deceleration'), dt));
    }
    this.vel = scale(fromHeading(direction), speed);
    // Exponential easing never quite reaches zero; settle fully so the
    // starfield comes to a dead stop.
    if (amp === 0 && speed < 0.05) this.vel = vec();
    this.pos = add(this.pos, scale(this.vel, dt));
    this.thrust = lerp(this.thrust, amp, damp(12, dt));
    this.turnNose(dt);
  }

  /** Eases the nose toward `desiredHeading`, banking (tilt) while it turns. */
  private turnNose(dt: number): void {
    let turned = 0;
    if (this.desiredHeading !== null) {
      turned = angleDiff(this.heading, this.desiredHeading) * damp(this.stats.get('turnRate'), dt);
      this.heading += turned;
    }
    this.tilt = lerp(this.tilt, clamp((turned / dt) * 0.12, -0.7, 0.7), damp(10, dt));
  }
}
