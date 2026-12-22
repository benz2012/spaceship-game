import type { StatModifier } from '../core/Stats';
import type { Vec2 } from '../core/math';
import type { LootTable } from '../world/loot';
import type { ShipStatKey } from '../world/Ship';

/**
 * How a tidbit enters the world.
 * - drift: appears just outside the player's view *as it was at that moment*
 *   and floats in a straight line that would carry it across that view. The
 *   player may have moved on and never see it; finding one is luck.
 * - fixed: sits still at a set position.
 */
export type TidbitSpawn =
  | {
      readonly kind: 'drift';
      /** Units per second, picked at random in [min, max]. */
      readonly speed: readonly [min: number, max: number];
    }
  | { readonly kind: 'fixed'; readonly position: Vec2 };

/** A temporary stat change (buff or nerf) applied to the ship that touches a tidbit. */
export interface TimedStatEffect {
  readonly stat: ShipStatKey;
  readonly modifier: Omit<StatModifier, 'source'>;
  readonly seconds: number;
}

/** What happens when a ship flies into a tidbit. */
export interface TidbitContact {
  /** Hull damage to the ship (0 for harmless). */
  readonly damage: number;
  /** Extra speed (units/s) the tidbit is shoved away with, on top of being pushed ahead of the ship; eases back to its drift. */
  readonly knockback: number;
  /** Speed (units/s) the ship is nudged back with. 0 = no bump. */
  readonly bump: number;
  /** Seconds before the same tidbit can affect a ship again. */
  readonly cooldown: number;
  /**
   * Immovable (e.g. rocks marking a mission route): the ship is pushed out
   * and stopped instead of the tidbit being shoved.
   */
  readonly anchored?: boolean;
  /** Reward-style tidbits: disappear on touch and drop their loot. */
  readonly consume?: boolean;
  /** Buffs/nerfs applied to the ship on touch. */
  readonly effects?: readonly TimedStatEffect[];
}

export interface TidbitDefinition {
  readonly id: string;
  /** Shown above it when the player is near (and, later, in a collection log). */
  readonly name: string;
  /** Picks the renderer in render/tidbits.ts. */
  readonly look: 'asteroid' | 'satellite' | 'starship' | 'boost';
  /** Show its name above it when the player is near. Off for pure scenery. */
  readonly nameLabel: boolean;
  /**
   * Which layer it lives on: 1 = the player's; less = farther back, so it
   * slides by slower as you fly and draws behind everything on the player's
   * layer. Its position is in that layer's own coordinates, so only use < 1
   * for scenery (no health, no contact).
   */
  readonly parallax: number;
  /** Overall opacity, 0..1. */
  readonly opacity: number;
  /** Size, world units. */
  readonly radius: number;
  /** Hits from the player's shots to destroy it; null = can't be shot or targeted. */
  readonly health: number | null;
  /** Dropped when destroyed (or consumed). */
  readonly loot: LootTable;
  /** How many exist at once. */
  readonly count: number;
  readonly spawn: TidbitSpawn;
  /** Seconds it exists before fading out, picked at random in [min, max]; null = until destroyed. */
  readonly lifetime: readonly [min: number, max: number] | null;
  /** Seconds the fade-out takes. */
  readonly fadeSeconds: number;
  /** Seconds until the next one appears, fixed or picked at random in [min, max]. */
  readonly respawnSeconds: number | readonly [min: number, max: number];
  /**
   * What the respawn timer counts from: 'gone' = after it fades out or is
   * destroyed; 'spawn' = from when it appeared, so one shows up every
   * `respawnSeconds` regardless.
   */
  readonly respawnFrom: 'gone' | 'spawn';
  /** Whether TIDBIT_SPAWN_RULES (start area, stations, idling) hold it back. Scenery ignores them. */
  readonly followsSpawnRules: boolean;
  /** null = ships pass through it. */
  readonly contact: TidbitContact | null;
}

/**
 * When tidbits may spawn. Nothing appears while the player is in the starting
 * area, at (or right next to) a station, or has been sitting still a while
 * (so idling can't farm them); due spawns wait until that changes.
 */
export const TIDBIT_SPAWN_RULES = {
  /** Radius around the player spawn point, units (the enemy ring starts at 10). */
  startAreaRadius: 9,
  /** Extra distance beyond a station's own radius, units. */
  stationMargin: 3,
  /** Seconds of sitting still after which nothing spawns. */
  maxStillSeconds: 5,
} as const;

/** Everything that can be spawned on the map. */
export const TIDBITS = {
  /** Drifts across your view now and then; shoot it for Matter, but don't ram it. */
  asteroid: {
    id: 'asteroid',
    name: 'Drifting Asteroid',
    look: 'asteroid',
    nameLabel: true,
    parallax: 1,
    opacity: 1,
    radius: 0.22, // about half an Outlaw Sentry
    health: 1,
    loot: { matter: [3, 5] },
    count: 1,
    spawn: { kind: 'drift', speed: [1, 2] },
    lifetime: [15, 20],
    fadeSeconds: 1.5,
    respawnSeconds: 60,
    respawnFrom: 'gone',
    followsSpawnRules: true,
    contact: { damage: 1, knockback: 2.5, bump: 0.6, cooldown: 0.8 },
  },
  /** Scenery: an old satellite tumbling past. Can't be shot or touched. */
  satellite: {
    id: 'satellite',
    name: 'Derelict Satellite',
    look: 'satellite',
    nameLabel: false,
    parallax: 0.75,
    opacity: 0.64,
    radius: 0.18, // about twice the shuttles around Adiaphoron
    health: null,
    loot: {},
    count: 1,
    spawn: { kind: 'drift', speed: [1, 2] },
    lifetime: [15, 20],
    fadeSeconds: 1.5,
    respawnSeconds: [40, 60],
    respawnFrom: 'spawn',
    followsSpawnRules: false,
    contact: null,
  },
  /** Scenery: some other pilot passing through. Can't be shot or touched. */
  starship: {
    id: 'starship',
    name: 'Passing Ship',
    look: 'starship',
    nameLabel: false,
    parallax: 0.75,
    opacity: 0.4,
    radius: 0.18,
    health: null,
    loot: {},
    count: 1,
    spawn: { kind: 'drift', speed: [1, 2] },
    lifetime: [15, 20],
    fadeSeconds: 1.5,
    respawnSeconds: [90, 120],
    respawnFrom: 'spawn',
    followsSpawnRules: false,
    contact: null,
  },
} as const satisfies Record<string, TidbitDefinition>;

/**
 * Tidbits that only missions place (along their routes), so no spawner
 * keeps them topped up: count 0, and positions come from the mission.
 */
export const MISSION_TIDBITS = {
  /** A rock fixed in place along a route. Can't be shot away; flying into it hurts. */
  routeRock: {
    id: 'routeRock',
    name: 'Asteroid',
    look: 'asteroid',
    nameLabel: false,
    parallax: 1,
    opacity: 1,
    radius: 0.4, // missions give each rock its own size
    health: null,
    loot: {},
    count: 0,
    spawn: { kind: 'fixed', position: { x: 0, y: 0 } },
    lifetime: null,
    fadeSeconds: 0.6,
    respawnSeconds: 0,
    respawnFrom: 'gone',
    followsSpawnRules: false,
    contact: { damage: 1, knockback: 0, bump: 1.2, cooldown: 0.8, anchored: true },
  },
  /**
   * Drifts across a route ahead of the ship. Pure obstacle: can't be shot
   * (so the gun doesn't waste itself on them) and drops nothing.
   */
  routeDrifter: {
    id: 'routeDrifter',
    name: 'Asteroid',
    look: 'asteroid',
    nameLabel: false,
    parallax: 1,
    opacity: 1,
    radius: 0.3,
    health: null,
    loot: {},
    count: 0,
    spawn: { kind: 'drift', speed: [1.5, 2.5] },
    lifetime: null,
    fadeSeconds: 0.6,
    respawnSeconds: 0,
    respawnFrom: 'gone',
    followsSpawnRules: false,
    contact: { damage: 1, knockback: 2.5, bump: 0.6, cooldown: 0.8 },
  },
  /** Fly through it for a few seconds of extra speed. */
  speedBoost: {
    id: 'speedBoost',
    name: 'Speed Boost',
    look: 'boost',
    nameLabel: false,
    parallax: 1,
    opacity: 1,
    radius: 0.3,
    health: null,
    loot: {},
    count: 0,
    spawn: { kind: 'fixed', position: { x: 0, y: 0 } },
    lifetime: null,
    fadeSeconds: 0.3,
    respawnSeconds: 0,
    respawnFrom: 'gone',
    followsSpawnRules: false,
    contact: {
      damage: 0,
      knockback: 0,
      bump: 0,
      cooldown: 0,
      consume: true,
      effects: [
        { stat: 'maxSpeed', modifier: { op: 'mul', value: 1.6 }, seconds: 3 },
        { stat: 'accelerationTime', modifier: { op: 'mul', value: 0.25 }, seconds: 3 },
      ],
    },
  },
} as const satisfies Record<string, TidbitDefinition>;
