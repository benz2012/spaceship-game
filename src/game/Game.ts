import {
  CAMERA,
  ENEMY_FIELD,
  FREIGHTER,
  MINIMAP,
  PICKUPS,
  PLAYER_SPAWN,
  REPAIR_OUTPOST,
  RESPAWN_FREEZE_SECONDS,
  RESPAWN_HEALTH,
  SPACE_STATION,
  TRADING_HUB,
  UNIT_PX,
  ROUTE_FLIGHT,
} from './config/tuning';
import { Freighter } from './world/Freighter';
import { TradingHub } from './world/TradingHub';
import { Missions } from './world/Missions';
import { MissionUI } from './ui/MissionUI';
import { RouteController } from './world/RouteController';
import { headingSliderLayout } from './hud/HeadingSlider';
import type { ShipController } from './world/Ship';
import { seededRng } from './core/rng';
import { Camera } from './engine/Camera';
import { Input } from './engine/Input';
import { Loop } from './engine/Loop';
import { Screen } from './engine/Screen';
import { Hud } from './hud/Hud';
import { Licenses } from './progression/Licenses';
import { Upgrades } from './progression/Upgrades';
import { Starfield } from './render/Starfield';
import { WorldRenderer } from './render/WorldRenderer';
import { homeKey, SAVE_VERSION, type SaveData } from './save/SaveData';
import { SaveStore } from './save/SaveStore';
import { SettingsUI } from './ui/SettingsUI';
import { Explosion, FloatingText, WarpIn } from './world/effects';
import { ringField } from './world/enemyField';
import { TIDBIT_SPAWN_RULES, TIDBITS, type TidbitDefinition } from './config/tidbits';
import { distance } from './core/math';
import { dropLoot } from './world/loot';
import { PlayerActivity } from './world/PlayerActivity';
import { TidbitSpawner } from './world/TidbitSpawner';
import { Pickup } from './world/Pickup';
import { RepairOutpost } from './world/RepairOutpost';
import { isDockable, type Station } from './world/Station';
import type { Ship } from './world/Ship';
import { createPlayerShip, createSentry } from './world/shipFactory';
import { SpaceStation } from './world/SpaceStation';
import { StationUI } from './ui/StationUI';
import type { Currency } from './world/Wallet';
import { World } from './world/World';

/** Top-level game: builds the world, wires systems together, applies game rules. */
export class Game {
  private readonly screen: Screen;
  private readonly input: Input;
  private readonly camera: Camera;
  private readonly world = new World();
  private readonly player: Ship;
  private readonly stars = new Starfield(seededRng(7));
  private readonly worldRenderer: WorldRenderer;
  private readonly hud: Hud;
  private readonly loop: Loop;
  private matterPopup: { text: FloatingText; total: number } | null = null;
  readonly upgrades: Upgrades;
  readonly licenses: Licenses;
  private readonly stationUI: StationUI;
  private readonly settingsUI: SettingsUI;
  /** Every enemy built from config, alive or not, so saves can refer to them. */
  private readonly enemies: Ship[] = [];
  /** Destroyed enemies → world time they come back. */
  private readonly respawnAt = new Map<Ship, number>();
  private readonly saves = new SaveStore();
  /** Time-based facts about the player (idle time etc.). */
  readonly activity: PlayerActivity;
  /** One per tidbit kind; keeps each topped up on the map. */
  private readonly tidbitSpawners: TidbitSpawner[] = [];
  /** One-time missions: offers, the one in progress, and which are done. */
  readonly missions: Missions;
  private readonly missionUI = new MissionUI();
  /** The player's normal controls, handed back when a mission's route controls end. */
  private readonly freeControls: ShipController;
  /** The first mission's giver; it leaves once its jobs are done. */
  private readonly freighter: Freighter;
  /** Ids of hidden stations the player has found (they then show on the minimap). */
  private readonly discovered = new Set<string>();
  /** Off once the save has been wiped, so nothing re-saves before the reload. */
  private savingEnabled = true;

  constructor(canvas: HTMLCanvasElement) {
    this.screen = new Screen(canvas);
    this.input = new Input(canvas);
    this.camera = new Camera(UNIT_PX, this.screen);
    this.worldRenderer = new WorldRenderer(this.camera);
    this.hud = new Hud(this.screen);

    this.player = createPlayerShip(this.input, PLAYER_SPAWN);
    this.world.addShip(this.player);
    this.freeControls = this.player.controller;
    this.activity = new PlayerActivity(this.player);
    for (const position of ringField(ENEMY_FIELD)) {
      const enemy = createSentry(position);
      this.enemies.push(enemy);
      this.world.addShip(enemy);
    }
    this.world.addStation(
      new RepairOutpost(
        REPAIR_OUTPOST.id,
        REPAIR_OUTPOST.name,
        REPAIR_OUTPOST.description,
        REPAIR_OUTPOST.position,
        REPAIR_OUTPOST.radius,
        REPAIR_OUTPOST.stats,
      ),
    );
    this.world.addStation(
      new SpaceStation(
        SPACE_STATION.id,
        SPACE_STATION.name,
        SPACE_STATION.description,
        SPACE_STATION.position,
        SPACE_STATION.radius,
        SPACE_STATION.licenseCost,
      ),
    );
    this.freighter = new Freighter(
      FREIGHTER.id,
      FREIGHTER.name,
      FREIGHTER.description,
      FREIGHTER.position,
      FREIGHTER.radius,
      FREIGHTER.heading,
    );
    this.world.addStation(this.freighter);
    this.world.addStation(
      new TradingHub(TRADING_HUB.id, TRADING_HUB.name, TRADING_HUB.description, TRADING_HUB.position, TRADING_HUB.radius),
    );

    // Missions: offered at their giver, announced as they start and end.
    this.missions = new Missions(this.world, this.player, {
      accepted: (def) => {
        if (def.controls === 'route') this.takeRouteControls();
        this.missionUI.accepted(def, this.stationName(def.destination));
      },
      failed: (def, reason) => {
        this.restoreControls();
        this.missionUI.failed(def, reason);
      },
      completed: (def) => {
        this.restoreControls();
        this.missionUI.completed(def);
        this.stationUI.refresh();
        this.syncFreighter();
        this.save();
      },
    });

    // Docking at a station offers its sheet (station info + its services).
    this.upgrades = new Upgrades(this.player);
    this.licenses = new Licenses(this.player.wallet!);
    this.stationUI = new StationUI(this.player, this.upgrades, this.licenses, this.missions);
    this.world.events.on('shipDocked', ({ ship, station }) => {
      if (ship === this.player && isDockable(station)) this.stationUI.dock(station);
    });
    this.world.events.on('shipUndocked', ({ ship, station }) => {
      if (ship === this.player && isDockable(station)) this.stationUI.undock(station);
    });
    this.world.events.on('pickupCollected', () => this.stationUI.refresh());

    // Feedback: each repair tick pops a "+N" over the ship.
    this.world.events.on('shipRepaired', ({ ship, amount }) => {
      if (ship === this.player) this.stationUI.refresh();
      this.world.addEffect(new FloatingText(() => ship.pos, `+${Math.round(amount)}`, '#5effc8'));
    });

    // Feedback: collecting Matter pops a grey "+N"; pickups in quick
    // succession add into the same popup instead of stacking.
    this.world.events.on('pickupCollected', ({ ship, pickup }) => {
      if (ship !== this.player) return;
      const popup = this.matterPopup;
      if (popup && popup.text.alive && popup.text.age < 0.4) {
        popup.total += pickup.amount;
        popup.text.refresh(`+${popup.total}`);
        return;
      }
      const text = new FloatingText(() => ship.pos, `+${pickup.amount}`, '#c3c8d0');
      this.matterPopup = { text, total: pickup.amount };
      this.world.addEffect(text);
    });

    // Rule: destroyed ships burst into their loot.
    this.world.events.on('shipDestroyed', ({ ship }) => dropLoot(this.world, ship.pos, ship.loot));

    // Tidbits: spawned per their config; drifting ones aim across the view
    // as it is when they spawn. Shooting one (or picking up a reward-style
    // one) drops its loot.
    for (const def of Object.values(TIDBITS) as TidbitDefinition[])
      this.tidbitSpawners.push(
        new TidbitSpawner(
          def,
          this.world,
          () => this.camera.viewRect(def.parallax),
          def.followsSpawnRules ? () => this.tidbitsMaySpawn() : () => true,
        ),
      );
    this.world.events.on('tidbitDestroyed', ({ tidbit }) => dropLoot(this.world, tidbit.pos, tidbit.def.loot));
    this.world.events.on('tidbitConsumed', ({ tidbit }) => dropLoot(this.world, tidbit.pos, tidbit.def.loot));

    // Feedback: ramming a tidbit kicks up dust; grabbing a boost flashes.
    this.world.events.on('tidbitContact', ({ tidbit, ship }) => {
      if (tidbit.def.contact?.consume) {
        this.world.addEffect(new Explosion(tidbit.pos, '#6ff2ff', 0.6, 0.3));
        if (tidbit.def.look === 'boost') this.world.addEffect(new FloatingText(() => ship.pos, 'BOOST', '#6ff2ff'));
        return;
      }
      const at = { x: (tidbit.pos.x + ship.pos.x) / 2, y: (tidbit.pos.y + ship.pos.y) / 2 };
      this.world.addEffect(new Explosion(at, '#b8ad9c', 0.35, 0.35));
    });

    // Feedback: any damage the player takes pops a red "-N" over the ship.
    this.world.events.on('shipDamaged', ({ ship, amount }) => {
      if (ship !== this.player || amount <= 0) return;
      this.activity.damaged();
      this.world.addEffect(new FloatingText(() => ship.pos, `-${Math.round(amount)}`, '#ff4d6d'));
    });

    // Rule: ships with a respawn time come back at full health where they started.
    this.world.events.on('shipDestroyed', ({ ship }) => {
      if (ship === this.player || ship.respawnSeconds === null) return;
      this.scheduleRespawn(ship, ship.respawnSeconds);
    });

    // Rule: when the player is destroyed, respawn at spawn, frozen for a while.
    this.world.events.on('shipDestroyed', ({ ship }) => {
      if (ship !== this.player) return;
      ship.respawn(PLAYER_SPAWN, RESPAWN_FREEZE_SECONDS, RESPAWN_HEALTH);
      // Linger on the explosion, then glide home so the player sees where they went.
      this.camera.panTo(PLAYER_SPAWN, CAMERA.respawnPanDelay, this.camera.panDurationTo(PLAYER_SPAWN));
    });

    // Settings (top sheet, opened from the avatar) can wipe the save.
    this.settingsUI = new SettingsUI(
      () => this.resetGame(),
      () => this.resetMissions(),
    );

    // Saving: restore what was there, then keep it up to date. Autosave runs
    // on a timer and whenever the page is hidden or closed (switching apps,
    // reloading), which is the moment mobile browsers may discard the tab.
    const saved = this.saves.load();
    if (saved) this.applySave(saved);
    window.setInterval(() => this.save(), 5000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.save();
    });
    window.addEventListener('pagehide', () => this.save());

    this.loop = new Loop(
      (dt) => this.update(dt),
      () => this.render(),
    );
  }

  start(): void {
    this.loop.start();
  }

  /** Tidbits wait during a mission, or while the player idles, is in the starting area, or at a station (see TIDBIT_SPAWN_RULES). */
  private tidbitsMaySpawn(): boolean {
    const p = this.player.pos;
    if (this.missions.route) return false; // nothing distracting from (or farmable on) a mission
    if (this.activity.secondsStill >= TIDBIT_SPAWN_RULES.maxStillSeconds) return false;
    if (distance(p, PLAYER_SPAWN) <= TIDBIT_SPAWN_RULES.startAreaRadius) return false;
    return this.world.stations.every((s) => distance(p, s.pos) > s.radius + TIDBIT_SPAWN_RULES.stationMargin);
  }

  /** A mission flown on its route: forward is automatic, the finger steers sideways. */
  private takeRouteControls(): void {
    const route = this.missions.route;
    if (!route) return;
    this.player.controller = new RouteController(
      this.input,
      route,
      () => this.camera.pxPerUnit,
      () => headingSliderLayout(this.screen).half / ROUTE_FLIGHT.maxHeading,
    );
    this.input.mode = 'route';
  }

  private restoreControls(): void {
    const c = this.player.controller;
    if (c instanceof RouteController) c.release(this.player);
    this.player.controller = this.freeControls;
    this.input.mode = 'stick';
  }

  /** The freighter is only around while it has a job to give. */
  private syncFreighter(): void {
    const f = this.freighter;
    const present = this.world.stations.includes(f);
    const needed = !this.missions.allDoneAt(f.id);
    if (needed && !present) this.world.addStation(f);
    if (!needed && present) {
      this.world.stations = this.world.stations.filter((s) => s !== f);
      // Its docking tracker won't run again, so close anything it opened.
      if (f.docked.has(this.player)) this.stationUI.undock(f);
    }
  }

  /** Settings → Reset missions: everything on offer again, the freighter back. */
  private resetMissions(): void {
    this.missions.reset();
    this.restoreControls();
    this.missionUI.dismissInfo();
    this.syncFreighter();
    this.save();
  }

  private stationName(id: string): string {
    const station = this.world.stations.find((s) => isDockable(s) && s.id === id);
    return station && isDockable(station) ? station.name : id;
  }

  /** Hidden stations show on the minimap once found: been near, or a mission points there. */
  private isKnown(station: Station): boolean {
    return !station.hiddenUntilFound || (isDockable(station) && this.discovered.has(station.id));
  }

  private discoverStations(): void {
    for (const s of this.world.stations) {
      if (!s.hiddenUntilFound || !isDockable(s) || this.discovered.has(s.id)) continue;
      if (this.missions.destination === s.id || distance(s.pos, this.player.pos) <= MINIMAP.rangeUnits)
        this.discovered.add(s.id);
    }
  }

  /** Brings a destroyed enemy back at its home after `seconds` of game time. */
  private scheduleRespawn(ship: Ship, seconds: number): void {
    this.respawnAt.set(ship, this.world.time + seconds);
    this.world.scheduler.after(seconds, () => {
      this.respawnAt.delete(ship);
      ship.respawn(ship.home, 0, ship.health.max);
      this.world.addShip(ship);
      this.world.addEffect(new WarpIn(ship.pos, '#ffb347', ship.radius * 2));
    });
  }

  /** The current game as plain JSON-ready data. */
  toSave(): SaveData {
    const p = this.player;
    return {
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      player: {
        pos: { ...p.pos },
        heading: p.heading,
        health: p.health.current,
        wallet: p.wallet?.all() ?? {},
      },
      upgrades: this.upgrades.snapshot(),
      licenses: this.licenses.list(),
      respawning: [...this.respawnAt].map(([ship, at]) => ({
        home: { ...ship.home },
        seconds: Math.max(0, at - this.world.time),
      })),
      pickups: this.world.pickups
        .filter((k) => k.alive)
        .map((k) => ({ currency: k.currency, amount: k.amount, pos: { ...k.pos } })),
      missions: { completed: this.missions.completedIds() },
      discovered: [...this.discovered],
    };
  }

  /** Puts a freshly built game into the saved state. */
  private applySave(data: SaveData): void {
    const p = this.player;
    // Upgrades first: they change max hull, which caps the health set below.
    this.upgrades.restore(data.upgrades);
    this.licenses.restore(data.licenses);
    this.missions.restore(data.missions?.completed ?? []);
    this.syncFreighter();
    for (const id of data.discovered ?? []) this.discovered.add(id);
    for (const [currency, amount] of Object.entries(data.player.wallet))
      p.wallet?.set(currency as Currency, amount);
    p.pos = { ...data.player.pos };
    p.heading = data.player.heading;
    p.health.set(Math.max(1, data.player.health));
    this.camera.snapTo(p.pos);

    const byHome = new Map(this.enemies.map((e) => [homeKey(e.home), e]));
    for (const { home, seconds } of data.respawning) {
      const enemy = byHome.get(homeKey(home));
      if (!enemy) continue; // the enemy layout changed since this save
      enemy.alive = false;
      this.scheduleRespawn(enemy, seconds);
    }
    this.world.ships = this.world.ships.filter((s) => s.alive);

    for (const k of data.pickups) {
      this.world.addPickup(new Pickup(k.currency, k.amount, PICKUPS[k.currency].radius, { ...k.pos }, { x: 0, y: 0 }));
    }
  }

  private save(): void {
    if (this.savingEnabled) this.saves.save(this.toSave());
  }

  /** Wipes the save and starts over from a fresh page. */
  private resetGame(): void {
    this.savingEnabled = false;
    this.saves.clear();
    window.location.reload();
  }

  private update(dt: number): void {
    this.activity.update(dt);
    for (const spawner of this.tidbitSpawners) spawner.update();
    this.world.update(dt);
    this.missions.update(dt);
    this.discoverStations();
    // During a mission: zoomed out, looking ahead. On route controls the
    // camera looks north and keeps the lane centered rather than the ship,
    // so the ship moves across the screen with the player's thumb.
    const route = this.missions.route;
    let focus = this.player.pos;
    if (route && this.missions.controls === 'route') {
      this.camera.frame(CAMERA.missionZoom, { x: 0, y: 1 }, CAMERA.missionLookAhead);
      focus = { x: route.crossing(this.player.pos.y).centerX, y: this.player.pos.y };
    } else if (route) {
      this.camera.frame(CAMERA.missionZoom, route.directionAt(this.missions.along), CAMERA.missionLookAhead);
    } else {
      this.camera.frame(1);
    }
    this.camera.follow(focus, this.player.normalizedVelocity, dt);
  }

  private render(): void {
    const { ctx, width, height } = this.screen;
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, width, height);

    this.stars.render(ctx, this.camera, width, height);
    const mission = this.missions.hud();
    if (mission && mission.outsideFor > 0) this.missionUI.dismissInfo();
    const markers = this.missions.markers();
    this.worldRenderer.render(ctx, this.world, this.player, {
      route: this.missions.route,
      markers,
      backTo: mission?.backTo ?? null,
    });
    const c = this.player.controller;
    const slider = c instanceof RouteController ? c.steering : null;
    // The slider is the steering feedback; otherwise the joystick (or finger ring).
    if (!slider) this.input.render(ctx);
    this.hud.render(ctx, this.world, this.player, {
      active: mission,
      slider,
      markers,
      isKnown: (s) => this.isKnown(s),
    });
    this.settingsUI.placeButton(this.hud.avatar);
  }
}
