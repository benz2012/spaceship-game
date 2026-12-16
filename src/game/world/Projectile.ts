import { add, length, scale, type Vec2 } from '../core/math';
import type { Faction } from './Ship';

/** How a projectile looks. Sizes are in world units. */
export interface ProjectileStyle {
  readonly color: string;
  readonly radius: number;
  /** Length of the drawn streak behind the projectile. */
  readonly trail: number;
}

/** A straight-flying shot that expires after travelling its range. */
export class Projectile {
  alive = true;
  private travelled = 0;

  constructor(
    readonly faction: Faction,
    public pos: Vec2,
    readonly vel: Vec2,
    readonly damage: number,
    readonly maxDistance: number,
    readonly style: ProjectileStyle,
  ) {}

  update(dt: number): void {
    this.pos = add(this.pos, scale(this.vel, dt));
    this.travelled += length(this.vel) * dt;
    if (this.travelled >= this.maxDistance) this.alive = false;
  }
}
