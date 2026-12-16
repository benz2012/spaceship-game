/**
 * Global tuning knobs. Ship and weapon numbers live in ships.ts / weapons.ts.
 */

/** Screen pixels per world unit at zoom 1. One unit is about one ship. */
export const UNIT_PX = 50;

export const PLAYER_SPAWN = { x: 0, y: 0 } as const;

/** After being destroyed the player reappears at spawn, frozen, for this long. */
export const RESPAWN_FREEZE_SECONDS = 5;

/** Where the first batch of enemies is scattered. */
export const ENEMY_FIELD = {
  innerRadius: 10,
  outerRadius: 20,
  minSpacing: 7,
  /** Fewer attempts leave natural gaps (nearest neighbour ~7–14 apart); more packs them tight at ~7. */
  attempts: 45,
  seed: 1,
} as const;

export const CAMERA = {
  /** At full speed the player sits this fraction of the short screen side off-center. */
  maxLeadFraction: 0.18,
  /** Spring pulling the player back toward center. */
  stiffness: 60,
  /** Below 1 the spring overshoots slightly when snapping back. */
  damping: 0.55,
  /** Background stars move at most this fraction of camera speed (nearest layer). */
  starParallax: 0.8,
} as const;
