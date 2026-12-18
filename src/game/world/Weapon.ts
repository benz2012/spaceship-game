import { add, normalize, scale, sub, type Vec2 } from '../core/math';
import { Stats } from '../core/Stats';
import { Projectile, type ProjectileStyle } from './Projectile';
import type { Ship } from './Ship';

export type WeaponStatKey = 'damage' | 'range' | 'cooldown' | 'projectileSpeed';

/** Anything a weapon can lock on to: a ship, a tidbit, ... */
export interface Target {
  readonly pos: Vec2;
  readonly radius: number;
  /** Units/s; lets leading weapons aim where it's going. */
  readonly vel?: Vec2;
}

/**
 * The data that defines a kind of weapon. Specs live in config/weapons.ts;
 * each ship gets its own `Weapon` instance made from one, so upgrades can
 * modify one ship's weapon without affecting anyone else's.
 */
export interface WeaponSpec {
  readonly id: string;
  readonly name: string;
  /** damage: per hit. range: world units. cooldown: seconds between shots. projectileSpeed: units/s. */
  readonly stats: Readonly<Record<WeaponStatKey, number>>;
  readonly projectile: ProjectileStyle;
  /** Aim where a moving target will be when the shot arrives, instead of where it is. */
  readonly leadsTarget?: boolean;
}

/**
 * A weapon mounted on a ship: its own stats, reload timer and current target.
 * Subclass and override `createProjectiles` for spreads, beams, etc.
 */
export class Weapon {
  readonly stats: Stats<WeaponStatKey>;
  /** What this weapon is currently locked on to (set by the World's fire control). */
  target: Target | null = null;
  /** Seconds since the last shot; drives the HUD's firing flash. */
  sinceFired = Infinity;
  private cooldownLeft = 0;

  constructor(readonly spec: WeaponSpec) {
    this.stats = new Stats(spec.stats);
  }

  get range(): number {
    return this.stats.get('range');
  }

  get ready(): boolean {
    return this.cooldownLeft <= 0;
  }

  /** 0 right after firing, rising to 1 when ready to fire again. */
  get reloadProgress(): number {
    const cooldown = this.stats.get('cooldown');
    return cooldown > 0 ? 1 - this.cooldownLeft / cooldown : 1;
  }

  update(dt: number): void {
    this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
    this.sinceFired += dt;
  }

  /** Fires at a target (or a world position) if reloaded. Returns the projectiles created. */
  fire(owner: Ship, at: Target | Vec2): Projectile[] {
    if (!this.ready) return [];
    this.cooldownLeft = this.stats.get('cooldown');
    this.sinceFired = 0;
    const aim = 'pos' in at ? this.aimPoint(owner, at) : at;
    return this.createProjectiles(owner, normalize(sub(aim, owner.pos)));
  }

  /**
   * Where to shoot at a target: straight at it, or for leading weapons at
   * the point where a shot meets it if it keeps its current velocity.
   */
  private aimPoint(owner: Ship, target: Target): Vec2 {
    const v = target.vel;
    if (!this.spec.leadsTarget || !v) return target.pos;
    // Solve |rel + v t| = speed * t for the earliest t > 0.
    const rel = sub(target.pos, owner.pos);
    const s = this.stats.get('projectileSpeed');
    const a = v.x * v.x + v.y * v.y - s * s;
    const b = 2 * (rel.x * v.x + rel.y * v.y);
    const c = rel.x * rel.x + rel.y * rel.y;
    let t: number;
    if (Math.abs(a) < 1e-9) t = b !== 0 ? -c / b : -1;
    else {
      const disc = b * b - 4 * a * c;
      if (disc < 0) return target.pos;
      const r1 = (-b - Math.sqrt(disc)) / (2 * a);
      const r2 = (-b + Math.sqrt(disc)) / (2 * a);
      t = Math.min(r1, r2) > 0 ? Math.min(r1, r2) : Math.max(r1, r2);
    }
    return t > 0 ? add(target.pos, scale(v, t)) : target.pos;
  }

  reset(): void {
    this.cooldownLeft = 0;
    this.sinceFired = Infinity;
    this.target = null;
  }

  protected createProjectiles(owner: Ship, dir: Vec2): Projectile[] {
    return [
      new Projectile(
        owner.faction,
        add(owner.pos, scale(dir, owner.radius)),
        scale(dir, this.stats.get('projectileSpeed')),
        this.stats.get('damage'),
        this.range,
        this.spec.projectile,
      ),
    ];
  }
}
