import type { LootTable } from '../world/loot';
import type { ShipStatKey, TargetKind } from '../world/Ship';
import type { WEAPONS } from './weapons';

export interface ShipBlueprint {
  /** Shown above enemies when you get close (and, later, in a collection log). null = no label. */
  readonly name: string | null;
  readonly stats: Readonly<Record<ShipStatKey, number>>;
  /** Collision radius, world units. */
  readonly radius: number;
  readonly weapons: readonly (keyof typeof WEAPONS)[];
  /** Dropped when destroyed. */
  readonly loot: LootTable;
  /** Seconds after being destroyed until it reappears where it started; null = gone for good. */
  readonly respawnSeconds: number | null;
  /** What its weapons lock on to, most important first (e.g. enemies before asteroids). */
  readonly targetOrder: readonly TargetKind[];
}

/** Base numbers for each ship type. Upgrades apply modifiers on top of these. */
export const SHIPS = {
  player: {
    name: null,
    stats: { maxHealth: 10, maxSpeed: 3.25, accelerationTime: 2.5, deceleration: 2, turnRate: 10, turnRadius: 2, magnetRange: 0.15 },
    radius: 0.45,
    weapons: ['pulseBlaster'],
    loot: {},
    respawnSeconds: null, // the player has its own respawn rule (see Game.ts)
    targetOrder: ['hostiles', 'tidbits'],
  },
  /** Basic stationary enemy: an anchored gun platform. */
  sentry: {
    name: 'Outlaw Sentry',
    stats: { maxHealth: 3, maxSpeed: 0, accelerationTime: 0, deceleration: 0, turnRate: 3, turnRadius: 0, magnetRange: 0 },
    radius: 0.45,
    weapons: ['sentryCannon'],
    loot: { matter: [1, 2] },
    respawnSeconds: 180,
    targetOrder: ['hostiles'],
  },
} as const satisfies Record<string, ShipBlueprint>;
