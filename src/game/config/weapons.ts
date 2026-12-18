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
    stats: { damage: 1, range: 3, cooldown: 1.5, projectileSpeed: 6 },
    projectile: { color: '#7fffd4', radius: 0.08, trail: 0.4 },
    // Leads moving targets (drifting asteroids). Enemy guns don't, so you can dodge them.
    leadsTarget: true,
  },
  sentryCannon: {
    id: 'sentryCannon',
    name: 'Sentry Cannon',
    stats: { damage: 1, range: 3, cooldown: 1.5, projectileSpeed: 6 },
    projectile: { color: '#ffb347', radius: 0.08, trail: 0.4 },
  },
} as const satisfies Record<string, WeaponSpec>;
