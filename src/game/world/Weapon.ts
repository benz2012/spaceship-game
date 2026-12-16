import { add, normalize, scale, sub, type Vec2 } from '../core/math';
import { Stats } from '../core/Stats';
import { Projectile, type ProjectileStyle } from './Projectile';
import type { Ship } from './Ship';

export type WeaponStatKey = 'damage' | 'range' | 'cooldown' | 'projectileSpeed';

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
}

/**
 * A weapon mounted on a ship: its own stats, reload timer and current target.
 * Subclass and override `createProjectiles` for spreads, beams, etc.
 */
export class Weapon {
  readonly stats: Stats<WeaponStatKey>;
  /** What this weapon is currently locked on to (set by the World's fire control). */
  target: Ship | null = null;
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

  /** Fires at a world position if reloaded. Returns the projectiles created. */
  fire(owner: Ship, at: Vec2): Projectile[] {
    if (!this.ready) return [];
    this.cooldownLeft = this.stats.get('cooldown');
    this.sinceFired = 0;
    return this.createProjectiles(owner, normalize(sub(at, owner.pos)));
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
