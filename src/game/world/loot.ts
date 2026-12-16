import { PICKUPS } from '../config/tuning';
import { fromHeading, scale } from '../core/math';
import { Pickup } from './Pickup';
import type { Ship } from './Ship';
import type { Currency } from './Wallet';
import type { World } from './World';

/** What a ship drops when destroyed: for each currency, a [min, max] number of blobs. */
export type LootTable = Partial<Record<Currency, readonly [min: number, max: number]>>;

/** Ejects a ship's loot outward from where it died, worth 1 each. */
export const dropLoot = (world: World, ship: Ship): void => {
  for (const [currency, [min, max]] of Object.entries(ship.loot) as [Currency, readonly [number, number]][]) {
    const count = min + Math.floor(Math.random() * (max - min + 1));
    for (let i = 0; i < count; i++) {
      const [lo, hi] = PICKUPS.ejectSpeed;
      const speed = lo + Math.random() * (hi - lo);
      const dir = fromHeading(Math.random() * Math.PI * 2);
      world.addPickup(new Pickup(currency, 1, PICKUPS[currency].radius, { ...ship.pos }, scale(dir, speed)));
    }
  }
};
