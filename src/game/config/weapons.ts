import type { WeaponSpec } from '../world/Weapon';

/**
 * Catalog of weapon types. Add new entries here; a ship equips one with
 * `new Weapon(WEAPONS.someId)`. Stats: damage per hit, range in units,
 * cooldown in seconds between shots, projectileSpeed in units/s.
 */
export const WEAPONS = {
  pulseBlaster: {
    id: 'pulseBlaster',
    name: 'Pulse Blaster',
    stats: { damage: 10, range: 5, cooldown: 1.5, projectileSpeed: 12 },
    projectile: { color: '#7fffd4', radius: 0.08, trail: 0.4 },
  },
  raiderCannon: {
    id: 'raiderCannon',
    name: 'Raider Cannon',
    stats: { damage: 10, range: 5, cooldown: 1.5, projectileSpeed: 12 },
    projectile: { color: '#ff7a4d', radius: 0.08, trail: 0.4 },
  },
} as const satisfies Record<string, WeaponSpec>;
