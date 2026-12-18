import { PICKUPS } from '../config/tuning';
import { fromHeading, scale, type Vec2 } from '../core/math';
import { Pickup } from './Pickup';
import type { Currency } from './Wallet';
import type { World } from './World';

/** What a ship drops when destroyed: for each currency, a [min, max] number of blobs. */
export type LootTable = Partial<Record<Currency, readonly [min: number, max: number]>>;

/** Ejects loot outward from `at` (where something died), worth 1 each. */
export const dropLoot = (world: World, at: Vec2, loot: LootTable): void => {
  for (const [currency, [min, max]] of Object.entries(loot) as [Currency, readonly [number, number]][]) {
    const count = min + Math.floor(Math.random() * (max - min + 1));
    for (let i = 0; i < count; i++) {
      const [lo, hi] = PICKUPS.ejectSpeed;
      const speed = lo + Math.random() * (hi - lo);
      const dir = fromHeading(Math.random() * Math.PI * 2);
      world.addPickup(new Pickup(currency, 1, PICKUPS[currency].radius, { ...at }, scale(dir, speed)));
    }
  }
};
