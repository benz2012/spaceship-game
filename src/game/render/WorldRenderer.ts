import { HUD } from '../config/tuning';
import { clamp, distance, normalize, scale, sub, type Vec2 } from '../core/math';
import type { Camera } from '../engine/Camera';
import type { Ship } from '../world/Ship';
import type { World } from '../world/World';
import { drawMatterBlob } from './matter';
import { drawStation } from './stations';
import { drawBolt, drawTidbit } from './tidbits';
import { drawBackArrow, drawMissionMarker, drawRoute } from './missions';
import type { MissionMarker } from '../world/Missions';
import type { Route } from '../world/Route';

/** Mission things drawn into the world. */
export interface MissionOverlay {
  readonly route: Route | null;
  readonly markers: readonly MissionMarker[];
  /** While off the route: the nearest point back on it. */
  readonly backTo: Vec2 | null;
}

/** Draws everything in world space: range rings, shots, ships, effects. */
export class WorldRenderer {
  constructor(private readonly camera: Camera) {}

  render(ctx: CanvasRenderingContext2D, world: World, player: Ship, mission: MissionOverlay): void {
    const cam = this.camera;
    const ppu = cam.pxPerUnit;

    // Scenery on farther-back layers goes behind everything else.
    for (const t of world.tidbits) if (t.def.parallax < 1) drawTidbit(ctx, t, cam);

    // The mission route lies under everything on the player's layer.
    if (mission.route) drawRoute(ctx, mission.route, cam, world.time, mission.backTo !== null);

    for (const station of world.stations) drawStation(ctx, station, cam, world.time);

    if (player.active) this.drawRangeRings(ctx, world, player);
    if (player.active) this.drawBoostTimer(ctx, world, player);

    for (const pickup of world.pickups) {
      const p = cam.toScreen(pickup.pos);
      // Pop in over the first moments instead of appearing full size.
      const grow = Math.min(1, pickup.age / 0.15);
      drawMatterBlob(ctx, p.x, p.y, pickup.radius * ppu * grow, pickup.seed, pickup.age);
    }

    for (const t of world.tidbits) if (t.def.parallax >= 1) drawTidbit(ctx, t, cam);

    for (const p of world.projectiles) {
      const head = cam.toScreen(p.pos);
      const tail = cam.toScreen(sub(p.pos, scale(normalize(p.vel), p.style.trail)));
      ctx.lineCap = 'round';
      ctx.strokeStyle = p.style.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = p.style.radius * ppu * 4;
      this.line(ctx, tail, head);
      ctx.globalAlpha = 1;
      ctx.lineWidth = p.style.radius * ppu * 2;
      this.line(ctx, tail, head);
    }

    for (const ship of world.ships) {
      const p = cam.toScreen(ship.pos);
      ctx.save();
      ctx.translate(p.x, p.y);
      // Blink while frozen after respawning.
      if (ship.frozen) ctx.globalAlpha = Math.sin(ship.frozenFor * 18) > 0 ? 0.85 : 0.3;
      ctx.rotate(ship.heading);
      ship.hull.draw(ctx, ship, ppu);
      ctx.restore();
    }
    // Health bars in a second pass so they sit on top of every ship.
    for (const ship of world.ships) {
      if (ship === player) continue;
      if (ship.health.fraction < 1) this.drawHealthBar(ctx, ship);
      if (ship.name) this.drawNameLabel(ctx, ship.pos, ship.radius, ship.name, player);
    }
    for (const t of world.tidbits) {
      if (t.def.nameLabel && !t.fading) this.drawNameLabel(ctx, t.pos, t.radius, t.name, player, t.opacity);
    }

    for (const effect of world.effects) effect.draw(ctx, cam);

    for (const marker of mission.markers) drawMissionMarker(ctx, marker, cam, world.time);
    if (mission.backTo && player.alive) drawBackArrow(ctx, player.pos, mission.backTo, cam, world.time);
  }

  /**
   * Dashed circle for each weapon's reach. Hidden until an enemy comes
   * within `rangeRingRevealDistance` of it, fading in as they approach;
   * bright while locked on.
   */
  private drawRangeRings(ctx: CanvasRenderingContext2D, world: World, ship: Ship): void {
    const p = this.camera.toScreen(ship.pos);
    const reveal = HUD.rangeRingRevealDistance;
    ctx.save();
    ctx.setLineDash([6, 10]);
    ctx.lineWidth = 1.5;
    for (const weapon of ship.weapons) {
      const near = world.findTarget(ship, weapon.range + reveal);
      if (!near) continue;
      const closeness = clamp(1 - (distance(ship.pos, near.pos) - weapon.range) / reveal, 0, 1);
      ctx.strokeStyle = weapon.target ? 'rgba(127, 255, 212, 0.45)' : `rgba(255, 255, 255, ${0.22 * closeness})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, weapon.range * this.camera.pxPerUnit, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * While a speed boost runs: a cyan ring around the ship that drains
   * clockwise from the top as time runs out, with a bolt where it starts.
   * Blinks in the last second.
   */
  private drawBoostTimer(ctx: CanvasRenderingContext2D, world: World, ship: Ship): void {
    const boost = world.timedEffects.find((e) => e.ship === ship && e.from.look === 'boost');
    if (!boost) return;
    if (boost.remaining < 1 && Math.floor(boost.remaining * 8) % 2 === 0) return;
    const p = this.camera.toScreen(ship.pos);
    const r = (ship.radius + 0.38) * this.camera.pxPerUnit;
    const frac = Math.max(0, boost.remaining / boost.seconds);
    const top = -Math.PI / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(111, 242, 255, 0.15)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(111, 242, 255, 0.9)';
    ctx.shadowColor = '#6ff2ff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, top, top + frac * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(5, 6, 15, 0.9)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - r, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9feff';
    drawBolt(ctx, p.x, p.y - r, 12);
    ctx.restore();
  }

  private drawHealthBar(ctx: CanvasRenderingContext2D, ship: Ship): void {
    const p = this.camera.toScreen(ship.pos);
    const w = ship.radius * 2 * this.camera.pxPerUnit;
    const y = p.y - ship.radius * this.camera.pxPerUnit - 10;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(p.x - w / 2, y, w, 4);
    ctx.fillStyle = '#ff5a6e';
    ctx.fillRect(p.x - w / 2, y, w * ship.health.fraction, 4);
  }

  /** A name above where a health bar would sit, fading in as the player nears. */
  private drawNameLabel(
    ctx: CanvasRenderingContext2D,
    pos: Vec2,
    radius: number,
    name: string,
    player: Ship,
    opacity = 1,
  ): void {
    const d = distance(pos, player.pos);
    const alpha = clamp((HUD.nameRevealDistance - d) / HUD.nameFadeDistance, 0, 1) * opacity;
    if (alpha <= 0) return;
    const p = this.camera.toScreen(pos);
    const y = p.y - radius * this.camera.pxPerUnit - 16;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.strokeText(name, p.x, y);
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(name, p.x, y);
    ctx.restore();
  }

  private line(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }): void {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}
