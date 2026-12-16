import {
  CAMERA,
  ENEMY_FIELD,
  PLAYER_SPAWN,
  REPAIR_OUTPOST,
  RESPAWN_FREEZE_SECONDS,
  RESPAWN_HEALTH,
  SPACE_STATION,
  UNIT_PX,
} from './config/tuning';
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
import { FloatingText, WarpIn } from './world/effects';
import { ringField } from './world/enemyField';
import { dropLoot } from './world/loot';
import { RepairOutpost } from './world/RepairOutpost';
import { isDockable } from './world/Station';
import type { Ship } from './world/Ship';
import { createPlayerShip, createSentry } from './world/shipFactory';
import { SpaceStation } from './world/SpaceStation';
import { StationUI } from './ui/StationUI';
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

  constructor(canvas: HTMLCanvasElement) {
    this.screen = new Screen(canvas);
    this.input = new Input(canvas);
    this.camera = new Camera(UNIT_PX, this.screen);
    this.worldRenderer = new WorldRenderer(this.camera);
    this.hud = new Hud(this.screen);

    this.player = createPlayerShip(this.input, PLAYER_SPAWN);
    this.world.addShip(this.player);
    for (const position of ringField(ENEMY_FIELD)) this.world.addShip(createSentry(position));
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

    // Docking at a station offers its sheet (station info + its services).
    this.upgrades = new Upgrades(this.player);
    this.licenses = new Licenses(this.player.wallet!);
    this.stationUI = new StationUI(this.player, this.upgrades, this.licenses);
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
    this.world.events.on('shipDestroyed', ({ ship }) => dropLoot(this.world, ship));

    // Rule: ships with a respawn time come back at full health where they started.
    this.world.events.on('shipDestroyed', ({ ship }) => {
      if (ship === this.player || ship.respawnSeconds === null) return;
      this.world.scheduler.after(ship.respawnSeconds, () => {
        ship.respawn(ship.home, 0, ship.health.max);
        this.world.addShip(ship);
        this.world.addEffect(new WarpIn(ship.pos, '#ffb347', ship.radius * 2));
      });
    });

    // Rule: when the player is destroyed, respawn at spawn, frozen for a while.
    this.world.events.on('shipDestroyed', ({ ship }) => {
      if (ship !== this.player) return;
      ship.respawn(PLAYER_SPAWN, RESPAWN_FREEZE_SECONDS, RESPAWN_HEALTH);
      // Linger on the explosion, then glide home so the player sees where they went.
      this.camera.panTo(PLAYER_SPAWN, CAMERA.respawnPanDelay, this.camera.panDurationTo(PLAYER_SPAWN));
    });

    this.loop = new Loop(
      (dt) => this.update(dt),
      () => this.render(),
    );
  }

  start(): void {
    this.loop.start();
  }

  private update(dt: number): void {
    this.world.update(dt);
    this.camera.follow(this.player.pos, this.player.normalizedVelocity, dt);
  }

  private render(): void {
    const { ctx, width, height } = this.screen;
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, width, height);

    this.stars.render(ctx, this.camera, width, height);
    this.worldRenderer.render(ctx, this.world, this.player);
    this.input.joystick.render(ctx);
    this.hud.render(ctx, this.world, this.player);
  }
}
