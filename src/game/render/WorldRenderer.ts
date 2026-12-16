import { HUD } from '../config/tuning';
import { clamp, distance, normalize, scale, sub } from '../core/math';
import type { Camera } from '../engine/Camera';
import type { Ship } from '../world/Ship';
import type { World } from '../world/World';
import { drawMatterBlob } from './matter';
import { drawStation } from './stations';

/** Draws everything in world space: range rings, shots, ships, effects. */
export class WorldRenderer {
  constructor(private readonly camera: Camera) {}

  render(ctx: CanvasRenderingContext2D, world: World, player: Ship): void {
    const cam = this.camera;
    const ppu = cam.pxPerUnit;

    for (const station of world.stations) drawStation(ctx, station, cam, world.time);

    if (player.active) this.drawRangeRings(ctx, world, player);

    for (const pickup of world.pickups) {
      const p = cam.toScreen(pickup.pos);
      // Pop in over the first moments instead of appearing full size.
      const grow = Math.min(1, pickup.age / 0.15);
      drawMatterBlob(ctx, p.x, p.y, pickup.radius * ppu * grow, pickup.seed, pickup.age);
    }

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
      if (ship.name) this.drawNameLabel(ctx, ship, player);
    }

    for (const effect of world.effects) effect.draw(ctx, cam);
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
      const near = world.nearestHostile(ship, weapon.range + reveal);
      if (!near) continue;
      const closeness = clamp(1 - (distance(ship.pos, near.pos) - weapon.range) / reveal, 0, 1);
      ctx.strokeStyle = weapon.target ? 'rgba(127, 255, 212, 0.45)' : `rgba(255, 255, 255, ${0.22 * closeness})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, weapon.range * this.camera.pxPerUnit, 0, Math.PI * 2);
      ctx.stroke();
    }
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

  /** The enemy's name above where its health bar sits, fading in as the player nears. */
  private drawNameLabel(ctx: CanvasRenderingContext2D, ship: Ship, player: Ship): void {
    const d = distance(ship.pos, player.pos);
    const alpha = clamp((HUD.nameRevealDistance - d) / HUD.nameFadeDistance, 0, 1);
    if (alpha <= 0) return;
    const p = this.camera.toScreen(ship.pos);
    const y = p.y - ship.radius * this.camera.pxPerUnit - 16;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.strokeText(ship.name!, p.x, y);
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(ship.name!, p.x, y);
    ctx.restore();
  }

  private line(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }): void {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}
