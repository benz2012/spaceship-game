import { GOVERNED_NAME, ZONE_NAME } from './lore';

/**
 * Global tuning knobs. Ship and weapon numbers live in ships.ts / weapons.ts.
 */

/** Screen pixels per world unit at zoom 1. One unit is about one ship. */
export const UNIT_PX = 50;

export const PLAYER_SPAWN = { x: 0, y: 0 } as const;

/** After being destroyed the player reappears at spawn, frozen, for this long... */
export const RESPAWN_FREEZE_SECONDS = 5;
/** ...with only this much hull; the repair outpost gets them back to full. */
export const RESPAWN_HEALTH = 1;

/** The starting zone's name (lives in lore.ts with the other names). */
export { ZONE_NAME };

/** Fly into the circle to trade Matter for hull. */
export const REPAIR_OUTPOST = {
  id: 'repair-outpost',
  name: 'Repair Outpost',
  description:
    'Kept running by some of the more congenial outlaws in this territory. No papers, no questions.',
  position: { x: 0, y: 5 },
  radius: 2,
  stats: { matterPerSecond: 1, healthPerMatter: 1 },
} as const;

/** Dock inside the circle to open the station's sheet (upgrades etc.). */
export const SPACE_STATION = {
  id: 'adiaphoron',
  name: 'Adiaphoron Station',
  description: `Independent waypoint on the edge of ${ZONE_NAME}. The yard crews refit any hull that can pay in Matter.`,
  position: { x: 20, y: 40 },
  radius: 4,
  /** One-time price to use this station's services (upgrades). */
  licenseCost: { matter: 5 },
} as const;

/** An outlaw hauler past the sentry ring; gives the first mission. Dock to talk. */
export const FREIGHTER = {
  id: 'unmarked-freighter',
  name: 'Unmarked Freighter',
  description: 'An outlaw hauler idling past the sentry line, running dark. Its captain prefers to work through middlemen.',
  // North of Adiaphoron, past the sentry ring: the way out toward Vestaguard space.
  position: { x: -12, y: 52 },
  /** Docking circle; the hull itself is about half the size of the repair outpost. */
  radius: 1.6,
  /** Which way its nose points (0 = north, clockwise). */
  heading: 0.25,
} as const;

/**
 * A Vestaguard trading hub at the end of the first mission's route; the
 * player's first step out of the starting zone. Off the minimap until found.
 */
export const TRADING_HUB = {
  id: 'emporiot',
  name: 'Emporiot',
  description: `${GOVERNED_NAME} trading hub. Whatever crosses between ${ZONE_NAME} and ${GOVERNED_NAME} space passes through here, with the right papers.`,
  position: { x: 2, y: 196 },
  radius: 4.5,
} as const;

/** Where the first batch of enemies is scattered. */
export const ENEMY_FIELD = {
  innerRadius: 10,
  /** Ring area is double the original 10–20 ring, so twice the enemies at the same spacing. */
  outerRadius: 26.5,
  minSpacing: 7,
  /**
   * Fewer attempts leave natural gaps (nearest neighbour ~7–14 apart); more
   * packs them tight at ~7. Scale with ring area to keep density the same.
   */
  attempts: 90,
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
  /** How quickly zoom and look-ahead ease to a new framing (per second). */
  framingRate: 1.5,
  /** During a mission: zoomed out to see more of the route... */
  missionZoom: 0.33,
  /** ...and centered this fraction of the view's height ahead of the ship along it (ship sits low on screen). */
  missionLookAhead: 0.25,
  /** On death: linger on the explosion this long (s) before panning home... */
  respawnPanDelay: 0.6,
  /** ...then pan for a time that grows with distance, within these bounds (s). */
  respawnPanMin: 0.8,
  respawnPanMax: 2.5,
  respawnPanSecondsPerUnit: 0.1,
} as const;

/**
 * Flying a mission route: forward is automatic (at the ship's top speed,
 * with its usual acceleration); the finger steers sideways, 1:1 with the
 * screen, and dragging down brakes.
 */
export const ROUTE_FLIGHT = {
  /**
   * 'heading': sideways drag turns the ship's nose (like a steering wheel),
   * and it keeps flying that way when you let go.
   * 'position': sideways drag moves the ship across the lane 1:1, and it
   * holds that line when you let go.
   */
  steering: 'heading' as 'heading' | 'position',
  /** Heading steering: finger travel (CSS px) per radian of turn (~0.75 px per degree). */
  pxPerRadian: 45,
  /** Heading steering: the nose never points further than this from north (radians), so the ship always climbs. */
  maxHeading: (70 * Math.PI) / 180,
  /** Heading steering: how fast (rad/s) the ship swings round to face the route when a mission starts. */
  alignRate: 3,
  /** Fastest sideways speed (units/s) for a ship with the reference turn radius... */
  lateralSpeed: 4,
  /** ...scaled by sqrt(referenceTurnRadius / turnRadius), so tighter-turning ships slide faster. */
  referenceTurnRadius: 2,
  /** How eagerly the ship closes the gap to where the finger wants it (per second). */
  lateralResponse: 8,
  /** Dragging down this far (CSS px) past a small dead zone is full brake... */
  brakeDragPx: 70,
  brakeDeadPx: 12,
  /** ...which slows to this fraction of top speed. */
  brakeSpeedFraction: 0.35,
  /** How quickly the ship's line follows the route's bends (per second). */
  bendRate: 4,
} as const;

/** Touch joystick: distance (CSS px) from its center at which it's fully deflected. */
export const JOYSTICK_RADIUS = 64;

export const HUD = {
  /** Neon palette shared by the HUD widgets. */
  accent: '#7fd8ff',
  panelFill: 'rgba(8, 16, 32, 0.55)',
  panelStroke: 'rgba(127, 216, 255, 0.45)',
  /** Fraction of screen width the top-left status panel takes. */
  panelWidthFraction: 0.75,
  /**
   * A weapon's dashed range ring only appears once an enemy is within this
   * many units beyond its range, fading in as they get closer.
   */
  rangeRingRevealDistance: 2,
  /** Enemy name labels fade in from this far away (units)... */
  nameRevealDistance: 6,
  /** ...reaching full opacity this much closer. */
  nameFadeDistance: 1.5,
} as const;

/** Collectible things floating in space. */
export const PICKUPS = {
  matter: { radius: 0.14 },
  /** Loot flies out of explosions at this speed range (units/s)... */
  ejectSpeed: [2, 4],
  /** ...and slows down at this rate (per second) while drifting. */
  drag: 3,
  /** Seconds after spawning before magnets can grab it, so the burst is visible. */
  collectDelay: 0.35,
  /** Top speed (units/s) of a pickup being pulled in; faster than the ship so it catches up. */
  magnetPullSpeed: 12,
} as const;

export const MINIMAP = {
  /** Same size as the joystick's base circle. */
  radiusPx: JOYSTICK_RADIUS,
  /** World units from the player to the minimap's edge. Further blips stick to the rim. */
  rangeUnits: 25,
  playerColor: '#5effc8',
  hostileColor: '#ff4d6d',
  pickupColor: 'rgba(170, 176, 186, 0.8)',
  stationColor: '#5effc8',
  spaceStationColor: '#7fd8ff',
  tradingHubColor: '#f3d98b',
  /** Mission markers (! for a job on offer, ? for where to deliver). */
  missionColor: '#ffd166',
} as const;
