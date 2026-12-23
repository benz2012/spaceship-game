import { MISSIONS, type MissionDefinition, type MissionFailure } from '../config/missions';
import { MISSION_TIDBITS } from '../config/tidbits';
import { distance, scale, type Vec2 } from '../core/math';
import { costEntries } from './Wallet';
import { Route, rightOf } from './Route';
import type { Ship } from './Ship';
import { createSentry } from './shipFactory';
import { isDockable, type DockableStation } from './Station';
import { Tidbit } from './Tidbit';
import type { World } from './World';

export type MissionStatus = 'available' | 'active' | 'complete';

/** The ship counts as on the route while any of it overlaps the lane. */
const ROUTE_TOLERANCE = 0.3;
const CARGO_SOURCE = 'mission:cargo';

const rand = (min: number, max: number): number => min + Math.random() * (max - min);

/** A mission in progress. */
interface ActiveMission {
  readonly def: MissionDefinition;
  readonly route: Route;
  /** Hits the cargo can still take. */
  cargo: number;
  /** Distance along the route the ship is at. */
  along: number;
  /** Seconds outside the lane so far; 0 while inside. */
  outsideFor: number;
  /** Nearest point back on the lane while outside. */
  backTo: Vec2 | null;
  /** Seconds left to reach the destination. */
  timeLeft: number;
  /** Seconds until the next asteroid crosses the lane (while in a crossing stretch). */
  crossTimer: number;
  /** Things this mission placed, removed when it ends. */
  readonly ships: Ship[];
  readonly tidbits: Tidbit[];
  readonly removeCargo: (() => void)[];
}

/** What the HUD shows for the mission in progress. */
export interface MissionHud {
  readonly title: string;
  readonly cargo: number;
  readonly cargoMax: number;
  /** 0..1 along the route. */
  readonly progress: number;
  /** Seconds outside the lane, or 0. */
  readonly outsideFor: number;
  readonly graceSeconds: number;
  /** Seconds left before the mission runs out of time, and the full limit. */
  readonly timeLeft: number;
  readonly timeLimit: number;
  /** Nearest point back on the lane while outside, else null. */
  readonly backTo: Vec2 | null;
}

/** A "!" (job on offer) or "?" (deliver here) shown over a station and on the minimap. */
export interface MissionMarker {
  readonly glyph: '!' | '?';
  readonly pos: Vec2;
  /** How far above `pos` to draw it in the world, units. */
  readonly lift: number;
}

export interface MissionCallbacks {
  accepted(def: MissionDefinition): void;
  failed(def: MissionDefinition, reason: MissionFailure): void;
  completed(def: MissionDefinition): void;
}

/**
 * Runs one-time missions: offers them at their giver, and while one is
 * active it loads the cargo (heavier ship), places the route's obstacles,
 * watches the ship stays on the route and the cargo survives, and pays out
 * on docking at the destination. A failed mission can be taken again; a
 * completed one never comes back.
 */
export class Missions {
  private readonly completed = new Set<string>();
  private active: ActiveMission | null = null;

  constructor(
    private readonly world: World,
    private readonly player: Ship,
    private readonly callbacks: MissionCallbacks,
  ) {
    world.events.on('shipDamaged', ({ ship, amount }) => {
      const m = this.active;
      if (!m || ship !== player || amount <= 0) return;
      m.cargo = Math.max(0, m.cargo - amount);
      if (m.cargo <= 0) this.fail('cargoDestroyed');
    });
    world.events.on('shipDestroyed', ({ ship }) => {
      if (ship === player && this.active) this.fail('shipDestroyed');
    });
    world.events.on('shipDocked', ({ ship, station }) => {
      if (ship === player && isDockable(station) && station.id === this.active?.def.destination) this.complete();
    });
  }

  status(id: string): MissionStatus {
    if (this.completed.has(id)) return 'complete';
    return this.active?.def.id === id ? 'active' : 'available';
  }

  /** Missions this station gives out (in any state). */
  offeredAt(stationId: string): MissionDefinition[] {
    return (Object.values(MISSIONS) as MissionDefinition[]).filter((def) => def.giver === stationId);
  }

  /** Station id the active mission delivers to, if any. */
  get destination(): string | null {
    return this.active?.def.destination ?? null;
  }

  get route(): Route | null {
    return this.active?.route ?? null;
  }

  /** How the active mission is flown, or null with no mission. */
  get controls(): MissionDefinition['controls'] | null {
    return this.active?.def.controls ?? null;
  }

  /** How far along the route the ship is, while a mission is active. */
  get along(): number {
    return this.active?.along ?? 0;
  }

  accept(id: string): boolean {
    const def = (MISSIONS as Record<string, MissionDefinition>)[id];
    if (!def || this.active || this.completed.has(id)) return false;
    const route = new Route(def.route.points, def.route.cornerRadius);
    if (def.controls === 'route' && !route.headsNorth)
      console.warn(`Mission ${def.id}: route controls need a route that always heads north.`);
    const m: ActiveMission = {
      def,
      route,
      cargo: def.cargo.integrity,
      along: 0,
      outsideFor: 0,
      backTo: null,
      timeLeft: def.timeLimitSeconds,
      crossTimer: 0,
      ships: [],
      tidbits: [],
      removeCargo: def.cargo.modifiers.map(({ stat, modifier }) =>
        this.player.stats.addModifier(stat, { ...modifier, source: CARGO_SOURCE }),
      ),
    };
    this.active = m;

    const { rocks, sentries, boosts } = def.obstacles;
    for (const r of rocks) this.place(m, new Tidbit(MISSION_TIDBITS.routeRock, route.at(r.along, r.side), { x: 0, y: 0 }, Infinity, r.radius));
    for (const b of boosts) this.place(m, new Tidbit(MISSION_TIDBITS.speedBoost, route.at(b.along, b.side), { x: 0, y: 0 }, Infinity));
    for (const s of sentries) {
      const sentry = createSentry(route.at(s.along, s.side), false);
      m.ships.push(sentry);
      this.world.addShip(sentry);
    }
    this.callbacks.accepted(def);
    return true;
  }

  update(dt: number): void {
    const m = this.active;
    if (!m || !this.player.alive) return;
    m.timeLeft -= dt;
    if (m.timeLeft <= 0) {
      this.fail('timeUp');
      return;
    }
    const p = m.route.project(this.player.pos);
    m.along = p.along;
    const atDestination = distance(this.player.pos, m.route.end) <= (m.def.route.points.at(-1)!.width / 2);
    // Flown on the route's own controls, the lane can't be left.
    if (m.def.controls === 'route' || p.offset <= p.halfWidth + ROUTE_TOLERANCE || atDestination) {
      m.outsideFor = 0;
      m.backTo = null;
    } else {
      m.outsideFor += dt;
      m.backTo = p.closest;
      if (m.outsideFor >= m.def.route.graceSeconds) {
        this.fail('leftRoute');
        return;
      }
    }
    this.updateCrossings(m, dt);
  }

  hud(): MissionHud | null {
    const m = this.active;
    if (!m) return null;
    return {
      title: m.def.title,
      cargo: m.cargo,
      cargoMax: m.def.cargo.integrity,
      progress: Math.min(1, m.along / m.route.length),
      outsideFor: m.outsideFor,
      graceSeconds: m.def.route.graceSeconds,
      timeLeft: Math.max(0, m.timeLeft),
      timeLimit: m.def.timeLimitSeconds,
      backTo: m.backTo,
    };
  }

  /** "!" over givers with a job on offer; "?" over the active mission's destination. */
  markers(): MissionMarker[] {
    const out: MissionMarker[] = [];
    for (const def of Object.values(MISSIONS) as MissionDefinition[]) {
      const status = this.status(def.id);
      if (status === 'complete') continue;
      if (status === 'available' && this.active) continue; // one job at a time
      const station = this.station(status === 'available' ? def.giver : def.destination);
      if (station) out.push({ glyph: status === 'available' ? '!' : '?', pos: station.pos, lift: station.radius + 0.9 });
    }
    return out;
  }

  /** Testing aid: abandons the active mission (no failure message) and forgets which are done. */
  reset(): void {
    if (this.active) this.end(this.active);
    this.completed.clear();
  }

  /** Whether every mission this station gives out is done (a freighter then leaves). */
  allDoneAt(stationId: string): boolean {
    return this.offeredAt(stationId).every((def) => this.completed.has(def.id));
  }

  /** Completed mission ids, for saving. */
  completedIds(): string[] {
    return [...this.completed];
  }

  restore(ids: readonly string[]): void {
    for (const id of ids) this.completed.add(id);
  }

  private complete(): void {
    const m = this.active;
    if (!m) return;
    this.end(m);
    this.completed.add(m.def.id);
    for (const [currency, amount] of costEntries(m.def.reward)) this.player.wallet?.add(currency, amount);
    this.callbacks.completed(m.def);
  }

  private fail(reason: MissionFailure): void {
    const m = this.active;
    if (!m) return;
    this.end(m);
    this.callbacks.failed(m.def, reason);
  }

  /** Unloads the cargo and clears away everything the mission placed. */
  private end(m: ActiveMission): void {
    this.active = null;
    for (const remove of m.removeCargo) remove();
    for (const ship of m.ships) ship.alive = false;
    for (const t of m.tidbits) t.alive = false;
  }

  private place(m: ActiveMission, t: Tidbit): void {
    m.tidbits.push(t);
    this.world.addTidbit(t);
  }

  /** In a crossing stretch, sends an asteroid across the lane a little ahead of the ship now and then. */
  private updateCrossings(m: ActiveMission, dt: number): void {
    const stretch = m.def.obstacles.crossings.find((c) => m.along >= c.from && m.along <= c.to);
    if (!stretch) return;
    m.crossTimer -= dt;
    if (m.crossTimer > 0) return;
    m.crossTimer = rand(stretch.every[0], stretch.every[1]);

    const along = Math.min(m.route.length, m.along + rand(5, 9));
    const side = Math.random() < 0.5 ? -1 : 1;
    const half = m.route.halfWidthAt(along);
    const across = rightOf(m.route.directionAt(along));
    const margin = 2.5;
    const start = m.route.at(along, side * (1 + margin / half));
    const speed = rand(stretch.speed[0], stretch.speed[1]);
    const lifetime = (2 * (half + margin)) / speed + 1;
    this.place(m, new Tidbit(MISSION_TIDBITS.routeDrifter, start, scale(across, -side * speed), lifetime));
  }

  private station(id: string): DockableStation | null {
    for (const s of this.world.stations) if (isDockable(s) && s.id === id) return s;
    return null;
  }
}
