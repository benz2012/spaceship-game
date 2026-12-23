import type { StatModifier } from '../core/Stats';
import type { RoutePoint } from '../world/Route';
import type { ShipStatKey } from '../world/Ship';
import type { Cost } from '../world/Wallet';
import { GOVERNED_NAME } from './lore';
import { FREIGHTER, TRADING_HUB } from './tuning';

/** Why a mission ended early. */
export type MissionFailure = 'leftRoute' | 'cargoDestroyed' | 'shipDestroyed' | 'timeUp';

/**
 * Something placed along a route, by distance along it (units) and sideways
 * position as a fraction of the lane's half-width (+1 = right-hand edge
 * facing along the route, -1 = left, beyond ±1 = outside the lane).
 */
export interface RoutePlacement {
  readonly along: number;
  readonly side: number;
}

export interface MissionDefinition {
  readonly id: string;
  readonly title: string;
  /** Station id where it's offered (shows a "!" while available). */
  readonly giver: string;
  /** Station id where it's handed in (shows a "?" while active). */
  readonly destination: string;
  /** The giver's pitch, shown with the Accept button. One string per paragraph. */
  readonly briefing: readonly string[];
  readonly acceptLabel: string;
  /** What the giver says while it's in progress. */
  readonly activeText: string;
  /** What the giver says once it's done (missions don't repeat). */
  readonly doneText: string;
  /** Shown when it's handed in. */
  readonly completeText: string;
  /** Shown when it fails, by reason; "return to try again" is added. */
  readonly failText: Readonly<Record<MissionFailure, string>>;
  readonly reward: Cost;
  /**
   * How the route is flown. 'route': forward is automatic and the player
   * steers sideways within the lane (it can't be left). 'free': normal
   * flying, and leaving the lane for `graceSeconds` fails the mission.
   */
  readonly controls: 'route' | 'free';
  /** Seconds from accepting to docking at the destination, or it fails. */
  readonly timeLimitSeconds: number;
  readonly cargo: {
    /** Hits it can take; every point of damage to the ship also hits the cargo. */
    readonly integrity: number;
    /** How the extra weight changes the ship while carried. */
    readonly modifiers: readonly { readonly stat: ShipStatKey; readonly modifier: Omit<StatModifier, 'source'> }[];
  };
  readonly route: {
    readonly points: readonly RoutePoint[];
    /** Rounds each corner into a curve reaching this far (units) along either side; 0 = sharp corners. */
    readonly cornerRadius: number;
    /** Seconds the ship may be outside the lane before the mission fails. */
    readonly graceSeconds: number;
  };
  /** Placed when the mission starts, removed when it ends. */
  readonly obstacles: {
    /** Immovable rocks: radius in units. */
    readonly rocks: readonly (RoutePlacement & { readonly radius: number })[];
    /** Outlaw sentries (they don't respawn). */
    readonly sentries: readonly RoutePlacement[];
    /** Speed boost blobs. */
    readonly boosts: readonly RoutePlacement[];
    /**
     * Stretches where asteroids drift across the lane ahead of the ship,
     * one every `every` seconds while the ship is between `from` and `to`.
     */
    readonly crossings: readonly {
      readonly from: number;
      readonly to: number;
      readonly every: readonly [min: number, max: number];
      /** Drift speed across the lane, units/s. */
      readonly speed: readonly [min: number, max: number];
    }[];
  };
}

/** Rocks scattered across a stretch of the route: [along, side, radius]. */
const rocks = (list: readonly [number, number, number][]) => list.map(([along, side, radius]) => ({ along, side, radius }));
const at = (list: readonly [number, number][]) => list.map(([along, side]) => ({ along, side }));

export const MISSIONS = {
  /**
   * The first job: carry an outlaw freighter's cargo to a Vestaguard trading
   * hub. The route is the player's way out of the starting zone.
   */
  middleman: {
    id: 'middleman',
    title: 'Middleman',
    giver: FREIGHTER.id,
    destination: TRADING_HUB.id,
    briefing: [
      `You've got the look of someone who isn't on a ${GOVERNED_NAME} list yet. Good.`,
      `I've got a hold full of something the ${GOVERNED_NAME} want badly and won't buy from the likes of me. They'll buy it from you. Take it to ${TRADING_HUB.name}.`,
      `Fly the route I give you. My people watch it, and nobody else does. Stray from it and the deal's off. Scratch up the crates and the deal's off. Keep the buyer waiting and the deal's off.`,
    ],
    acceptLabel: 'Load the cargo',
    activeText: `${TRADING_HUB.name} is at the end of the route. Don't keep them waiting.`,
    doneText: `Clean work. I'll have more when the next load comes in.`,
    completeText: `The dock crew at ${TRADING_HUB.name} unload the crates without a word, and the payment comes through. Whatever was in them, the ${GOVERNED_NAME} wanted it.`,
    failText: {
      leftRoute: `You strayed from the route and the watchers lost you. The deal's off.`,
      cargoDestroyed: `The crates didn't survive the trip.`,
      shipDestroyed: `Your ship went down, and the cargo with it.`,
      timeUp: `Too slow. The buyer's window closed before you made it.`,
    },
    reward: { matter: 30 },
    controls: 'route',
    // A clean run at base speed takes about a minute.
    timeLimitSeconds: 80,
    cargo: {
      integrity: 6,
      modifiers: [
        { stat: 'maxSpeed', modifier: { op: 'mul', value: 0.85 } },
        { stat: 'accelerationTime', modifier: { op: 'mul', value: 1.3 } },
        { stat: 'turnRadius', modifier: { op: 'mul', value: 1.25 } },
      ],
    },
    route: {
      // From the freighter, north to the hub, winding but always heading up
      // the screen (a phone's long side). Width is the lane's full width.
      points: [
        { x: FREIGHTER.position.x, y: FREIGHTER.position.y, width: 6 },
        { x: -8, y: 68, width: 6 },
        { x: -14, y: 84, width: 5.5 },
        { x: -6, y: 100, width: 5 },
        { x: -9, y: 116, width: 3.5 }, // the gate
        { x: -2, y: 132, width: 5 },
        { x: -8, y: 150, width: 5 },
        { x: 0, y: 166, width: 4.5 },
        { x: -4, y: 182, width: 5 },
        { x: TRADING_HUB.position.x, y: TRADING_HUB.position.y, width: TRADING_HUB.radius * 2 },
      ],
      cornerRadius: 7,
      graceSeconds: 3,
    },
    obstacles: {
      rocks: rocks([
        // The belt.
        [22, -0.5, 0.45],
        [25, 0.4, 0.35],
        [28, -0.1, 0.55],
        [31, 0.6, 0.4],
        [33, -0.7, 0.35],
        [36, 0.15, 0.45],
        [39, -0.45, 0.5],
        [41, 0.55, 0.3],
        [44, -0.05, 0.4],
        [47, 0.5, 0.5],
        [49, -0.6, 0.35],
        // Posts either side of the gate.
        [68, -0.85, 0.4],
        [68, 0.85, 0.4],
        // A last couple before the hub.
        [141, 0.45, 0.4],
        [144, -0.5, 0.45],
      ]),
      // Just outside the lane, alternating sides: hug the far edge to stay out of range.
      sentries: at([
        [80, 1.5],
        [88, -1.5],
        [96, 1.5],
      ]),
      boosts: at([
        [10, 0],
        [42, -0.75],
        [92, 0],
        [118, 0.4],
      ]),
      crossings: [{ from: 104, to: 136, every: [2.2, 3.5], speed: [1.5, 2.5] }],
    },
  },
} as const satisfies Record<string, MissionDefinition>;
