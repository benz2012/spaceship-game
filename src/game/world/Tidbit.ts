import type { TidbitDefinition } from '../config/tidbits';
import { add, scale, vec, type Vec2 } from '../core/math';

/**
 * A spawnable item on the map: an asteroid now; rewards, buffs and nerfs
 * later. Everything about how it behaves comes from its definition; the World
 * moves it, ages it, resolves shots and contact, and the TidbitSpawner
 * creates and replaces it.
 */
export class Tidbit {
  alive = true;
  /** Seconds since spawned. */
  age = 0;
  health: number;
  hitFlash = 0;
  /** Seconds until contact can affect a ship again. */
  contactCooldown = 0;
  /** Extra velocity from being shoved; eases back to zero. */
  knockVel: Vec2 = vec();
  /** Visual rotation, radians. */
  angle = Math.random() * Math.PI * 2;
  readonly spin = (Math.random() - 0.5) * 1.2;
  /** Per-tidbit randomness for its shape. */
  readonly seed = Math.random() * 1000;

  constructor(
    readonly def: TidbitDefinition,
    public pos: Vec2,
    /** Its own steady velocity (zero for fixed tidbits). */
    readonly driftVel: Vec2,
    /** Seconds before it starts fading; Infinity = forever. */
    readonly lifetime: number,
    /** Overrides the definition's size, e.g. rocks of different sizes along a route. */
    private readonly size: number = def.radius,
  ) {
    this.health = def.health ?? Infinity;
  }

  get radius(): number {
    return this.size;
  }

  get name(): string {
    return this.def.name;
  }

  get vel(): Vec2 {
    return add(this.driftVel, this.knockVel);
  }

  /** Past its lifetime and fading away: no longer shot at or touched. */
  get fading(): boolean {
    return this.age >= this.lifetime;
  }

  /** 1 normally, falling to 0 over the fade-out. */
  get opacity(): number {
    if (!this.fading) return 1;
    return Math.max(0, 1 - (this.age - this.lifetime) / Math.max(0.001, this.def.fadeSeconds));
  }

  /** Whether weapons can lock on to it and shots can hit it. */
  get targetable(): boolean {
    return this.alive && !this.fading && this.def.health !== null;
  }

  /** Moves and ages it. Returns true on the step its fade-out finishes. */
  update(dt: number): boolean {
    this.age += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.contactCooldown = Math.max(0, this.contactCooldown - dt);
    this.knockVel = scale(this.knockVel, Math.exp(-2 * dt));
    this.pos = add(this.pos, scale(this.vel, dt));
    this.angle += this.spin * dt;
    return this.fading && this.opacity <= 0;
  }
}
