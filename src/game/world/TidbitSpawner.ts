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
 * configured delay. Anything ready waits while `canSpawn` says no (the
 * player is in the starting area or at a station).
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
    /** A circle drift paths must avoid, read at spawn time (the player's gun reach). */
    private readonly keepAway: () => KeepAway | undefined = () => undefined,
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
    if (!this.mine.delete(tidbit)) return;
    this.world.scheduler.after(this.def.respawnSeconds, () => this.ready++);
  }

  private spawn(): void {
    const def = this.def;
    const lifetime = def.lifetime ? rand(def.lifetime[0], def.lifetime[1]) : Infinity;
    let tidbit: Tidbit;
    if (def.spawn.kind === 'fixed') {
      tidbit = new Tidbit(def, { ...def.spawn.position }, { x: 0, y: 0 }, lifetime);
    } else {
      const { pos, dir } = driftPath(this.view(), def.radius, this.keepAway());
      tidbit = new Tidbit(def, pos, scale(dir, rand(def.spawn.speed[0], def.spawn.speed[1])), lifetime);
    }
    this.mine.add(tidbit);
    this.world.addTidbit(tidbit);
  }
}

/** A circle a drift path must not cross, e.g. the player's gun range. */
export interface KeepAway {
  readonly center: Vec2;
  readonly radius: number;
}

/**
 * A start point just outside the view and a direction that carries it
 * across: pick a point in the view and a random direction, then back up
 * along that direction until just past the edge. With `keepAway`, only
 * paths whose straight line stays outside that circle are used (tried at
 * random; on a narrow screen that mostly leaves paths along the long side).
 */
export const driftPath = (view: ViewRect, radius: number, keepAway?: KeepAway): { pos: Vec2; dir: Vec2 } => {
  const { center: c, halfWidth: hw, halfHeight: hh } = view;
  for (let attempt = 0; attempt < 200; attempt++) {
    const through = { x: c.x + rand(-0.9, 0.9) * hw, y: c.y + rand(-0.9, 0.9) * hh };
    const dir = fromHeading(Math.random() * Math.PI * 2);
    if (keepAway && lineDistance(through, dir, keepAway.center) <= keepAway.radius) continue;
    // How far back along -dir until we leave the view, per axis.
    const backX = dir.x > 0 ? (through.x - (c.x - hw)) / dir.x : dir.x < 0 ? (c.x + hw - through.x) / -dir.x : Infinity;
    const backY = dir.y > 0 ? (through.y - (c.y - hh)) / dir.y : dir.y < 0 ? (c.y + hh - through.y) / -dir.y : Infinity;
    const back = Math.min(backX, backY) + radius + 0.5;
    return { pos: { x: through.x - dir.x * back, y: through.y - dir.y * back }, dir };
  }
  // The circle covers the view (e.g. a long gun range): skim just past its
  // edge instead, starting outside the view. It may not be visible.
  const dir = fromHeading(Math.random() * Math.PI * 2);
  const side = { x: -dir.y, y: dir.x };
  const k = keepAway!;
  const through = { x: k.center.x + side.x * (k.radius + 0.1), y: k.center.y + side.y * (k.radius + 0.1) };
  const back = Math.hypot(hw, hh) + Math.hypot(through.x - c.x, through.y - c.y) + radius + 0.5;
  return { pos: { x: through.x - dir.x * back, y: through.y - dir.y * back }, dir };
};

/** Distance from `p` to the infinite line through `through` along unit `dir`. */
const lineDistance = (through: Vec2, dir: Vec2, p: Vec2): number =>
  Math.abs((p.x - through.x) * dir.y - (p.y - through.y) * dir.x);
