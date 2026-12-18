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
  readonly look: 'asteroid';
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
  /** Seconds until a replacement appears (after it fades out or is destroyed). */
  readonly respawnSeconds: number;
  /** null = ships pass through it. */
  readonly contact: TidbitContact | null;
}

/**
 * Where tidbits never appear: while the player is in the starting area, or
 * at (or right next to) a station, nothing spawns; it waits until they leave.
 */
export const TIDBIT_QUIET_ZONES = {
  /** Radius around the player spawn point, units (the enemy ring starts at 10). */
  startAreaRadius: 9,
  /** Extra distance beyond a station's own radius, units. */
  stationMargin: 3,
  /**
   * Drifting tidbits' paths stay this far (units) outside the player's gun
   * range, measured from where the player was when it spawned.
   */
  gunRangeMargin: 0.3,
} as const;

/** Everything that can be spawned on the map. */
export const TIDBITS = {
  /** Drifts across your view now and then; shoot it for Matter, but don't ram it. */
  asteroid: {
    id: 'asteroid',
    name: 'Drifting Asteroid',
    look: 'asteroid',
    radius: 0.22, // about half an Outlaw Sentry
    health: 1,
    loot: { matter: [3, 5] },
    count: 1,
    spawn: { kind: 'drift', speed: [1, 2] },
    lifetime: [15, 20],
    fadeSeconds: 1.5,
    respawnSeconds: 60,
    contact: { damage: 1, knockback: 2.5, bump: 0.6, cooldown: 0.8 },
  },
} as const satisfies Record<string, TidbitDefinition>;
