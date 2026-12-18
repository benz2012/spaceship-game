import type { TidbitDefinition } from '../config/tidbits';
import { fromHeading, scale, type Vec2 } from '../core/math';
import { Tidbit } from './Tidbit';
import type { World } from './World';

/** The player's view in world units: center and half-extents. */
export interface ViewRect {
  readonly center: Vec2;
  readonly halfWidth: number;
  readonly halfHeight: number;
}

const rand = (min: number, max: number): number => min + Math.random() * (max - min);

/**
 * Keeps `def.count` of one kind of tidbit in the world: spawns them, and
 * when one expires or is destroyed, readies a replacement after the
 * configured delay (or, with respawnFrom 'spawn', readies the next one a
 * set time after each spawn). Anything ready waits while `canSpawn` says no.
 */
export class TidbitSpawner {
  /** Spawns that are due, waiting for `canSpawn`. */
  private ready: number;
  /** Tidbits this spawner created, so it only replaces its own. */
  private readonly mine = new Set<Tidbit>();

  constructor(
    private readonly def: TidbitDefinition,
    private readonly world: World,
    /** The player's current view, read at the moment of each spawn. */
    private readonly view: () => ViewRect,
    /** Whether spawning is allowed right now. */
    private readonly canSpawn: () => boolean,
  ) {
    this.ready = def.count;
    world.events.on('tidbitExpired', ({ tidbit }) => this.replace(tidbit));
    world.events.on('tidbitDestroyed', ({ tidbit }) => this.replace(tidbit));
  }

  /** Spawns whatever is due, if allowed; call every step. */
  update(): void {
    while (this.ready > 0 && this.canSpawn()) {
      this.ready--;
      this.spawn();
    }
  }

  private replace(tidbit: Tidbit): void {
    if (!this.mine.delete(tidbit) || this.def.respawnFrom !== 'gone') return;
    this.scheduleNext();
  }

  private scheduleNext(): void {
    const r = this.def.respawnSeconds;
    this.world.scheduler.after(typeof r === 'number' ? r : rand(r[0], r[1]), () => this.ready++);
  }

  private spawn(): void {
    const def = this.def;
    const lifetime = def.lifetime ? rand(def.lifetime[0], def.lifetime[1]) : Infinity;
    let tidbit: Tidbit;
    if (def.spawn.kind === 'fixed') {
      tidbit = new Tidbit(def, { ...def.spawn.position }, { x: 0, y: 0 }, lifetime);
    } else {
      const { pos, dir } = driftPath(this.view(), def.radius);
      tidbit = new Tidbit(def, pos, scale(dir, rand(def.spawn.speed[0], def.spawn.speed[1])), lifetime);
    }
    this.mine.add(tidbit);
    this.world.addTidbit(tidbit);
    if (def.respawnFrom === 'spawn') this.scheduleNext();
  }
}

/**
 * A start point just outside the view and a direction that carries it
 * across: pick a point in the middle part of the view and a random
 * direction, then back up along that direction until just past the edge.
 */
export const driftPath = (view: ViewRect, radius: number): { pos: Vec2; dir: Vec2 } => {
  const { center: c, halfWidth: hw, halfHeight: hh } = view;
  const through = { x: c.x + rand(-0.6, 0.6) * hw, y: c.y + rand(-0.6, 0.6) * hh };
  const dir = fromHeading(Math.random() * Math.PI * 2);
  // How far back along -dir until we leave the view, per axis.
  const backX = dir.x > 0 ? (through.x - (c.x - hw)) / dir.x : dir.x < 0 ? (c.x + hw - through.x) / -dir.x : Infinity;
  const backY = dir.y > 0 ? (through.y - (c.y - hh)) / dir.y : dir.y < 0 ? (c.y + hh - through.y) / -dir.y : Infinity;
  const back = Math.min(backX, backY) + radius + 0.5;
  return { pos: { x: through.x - dir.x * back, y: through.y - dir.y * back }, dir };
};
