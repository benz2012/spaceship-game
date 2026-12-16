import type { LootTable } from '../world/loot';
import type { ShipStatKey } from '../world/Ship';
import type { WEAPONS } from './weapons';

export interface ShipBlueprint {
  readonly stats: Readonly<Record<ShipStatKey, number>>;
  /** Collision radius, world units. */
  readonly radius: number;
  readonly weapons: readonly (keyof typeof WEAPONS)[];
  /** Dropped when destroyed. */
  readonly loot: LootTable;
}

/** Base numbers for each ship type. Upgrades apply modifiers on top of these. */
export const SHIPS = {
  player: {
    stats: { maxHealth: 100, maxSpeed: 8, acceleration: 4, deceleration: 2, turnRate: 10, magnetRange: 1.5 },
    radius: 0.45,
    weapons: ['pulseBlaster'],
    loot: {},
  },
  raider: {
    stats: { maxHealth: 30, maxSpeed: 0, acceleration: 0, deceleration: 0, turnRate: 3, magnetRange: 0 },
    radius: 0.45,
    weapons: ['raiderCannon'],
    loot: { matter: [1, 2] },
  },
} as const satisfies Record<string, ShipBlueprint>;
