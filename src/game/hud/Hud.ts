import { HUD, MINIMAP } from '../config/tuning';
import type { Screen } from '../engine/Screen';
import type { Ship } from '../world/Ship';
import type { World } from '../world/World';
import { drawPositionIcon, roundCoord } from '../render/position';
import { drawMatterBlob } from '../render/matter';
import { drawMinimap } from './Minimap';
import { drawHeadingSlider, HEADING_SLIDER_HEIGHT, headingSliderLayout, type HeadingSliderState } from './HeadingSlider';
import { drawWeaponIndicator } from './WeaponIndicator';
import { drawMissionTracker, drawOffRouteWarning } from './MissionTracker';
import type { MissionHud, MissionMarker } from '../world/Missions';
import type { Station } from '../world/Station';

/** Mission state the HUD shows. */
export interface HudMission {
  readonly active: MissionHud | null;
  /** Shown along the bottom while steering a mission route by heading. */
  readonly slider: HeadingSliderState | null;
  readonly markers: readonly MissionMarker[];
  readonly isKnown: (station: Station) => boolean;
}

const MARGIN = 10;
/** Most cells the hull bar is divided into before each cell covers more hull. */
const MAX_CELLS = 15;

/**
 * Hull per bar cell: 1 until max hull passes MAX_CELLS (15 → 15 cells), then
 * 2 (20 → 10 cells), then 3 past 30, and so on.
 */
export const hullPerCell = (maxHull: number): number => Math.max(1, Math.ceil(maxHull / MAX_CELLS));
const PANEL_H = 60;
const WEAPON_R = 28;

/**
 * Screen-space overlay. Top: status panel (avatar, health, position) on the
 * left, weapon buttons in line on the right. Bottom-left: minimap, kept clear
 * of a right-handed thumb.
 */
export class Hud {
  /** Where the avatar was last drawn (CSS px); tapping it opens settings. */
  avatar = { x: 0, y: 0, r: 0 };

  /** For the "just collected" pulse on the Matter counter. */
  private shownMatter = 0;
  private matterPulseUntil = 0;

  constructor(private readonly screen: Screen) {}

  render(ctx: CanvasRenderingContext2D, world: World, player: Ship, mission: HudMission): void {
    const { width, height, safe } = this.screen;
    const top = safe.top + MARGIN;
    const left = safe.left + MARGIN;
    const right = width - safe.right - MARGIN;
    const midY = top + PANEL_H / 2;

    // Weapon buttons first, right-aligned, so the panel can take what's left.
    let x = right - WEAPON_R;
    for (const weapon of [...player.weapons].reverse()) {
      drawWeaponIndicator(ctx, weapon, x, midY, WEAPON_R);
      x -= WEAPON_R * 2 + 8;
    }
    const panelW = Math.min(width * HUD.panelWidthFraction, x + WEAPON_R - 10 - left);
    this.drawStatusPanel(ctx, player, left, top, panelW);

    drawMinimap(
      ctx,
      world,
      player,
      left + MINIMAP.radiusPx,
      height - safe.bottom - MARGIN - MINIMAP.radiusPx - (mission.slider ? HEADING_SLIDER_HEIGHT : 0),
      mission.markers,
      mission.isKnown,
    );

    if (mission.slider) drawHeadingSlider(ctx, headingSliderLayout(this.screen), mission.slider);

    const m = mission.active;
    if (m) {
      drawMissionTracker(ctx, m, left, top + PANEL_H + 8, Math.min(panelW, 240));
      if (m.outsideFor > 0 && !player.frozen) drawOffRouteWarning(ctx, m, width, height, world.time);
    }

    if (player.frozen) this.drawRespawnCountdown(ctx, player, width / 2, height * 0.3);
  }

  private drawStatusPanel(ctx: CanvasRenderingContext2D, player: Ship, x: number, y: number, w: number): void {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, PANEL_H, 14);
    ctx.fillStyle = HUD.panelFill;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = HUD.panelStroke;
    ctx.shadowColor = HUD.accent;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();

    const avatarR = 21;
    const avatarX = x + 9 + avatarR;
    this.avatar = { x: avatarX, y: y + PANEL_H / 2, r: avatarR };
    drawAvatar(ctx, player, avatarX, y + PANEL_H / 2, avatarR);

    // Health: label + numbers, then the bar, then the position readout.
    const barX = avatarX + avatarR + 10;
    const barW = x + w - 12 - barX;
    const frac = player.health.fraction;
    const color = frac > 0.5 ? '#5effc8' : frac > 0.25 ? '#ffd166' : '#ff4d6d';

    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(232, 248, 255, 0.7)';
    ctx.textAlign = 'left';
    ctx.fillText('HULL', barX, y + 17);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.fillText(`${Math.ceil(player.health.current)} / ${Math.round(player.health.max)}`, barX + barW, y + 17);

    const barY = y + 22;
    const barH = 10;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    if (frac > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(barW * frac, 4), barH, 3);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();
    }
    // Cell dividers on whole hull points, so cells line up with how the bar
    // fills: one per hull up to MAX_CELLS, then two per hull, and so on.
    const max = player.health.max;
    const perCell = hullPerCell(max);
    ctx.fillStyle = 'rgba(8, 16, 32, 0.6)';
    for (let hp = perCell; hp < max; hp += perCell) ctx.fillRect(barX + (barW * hp) / max - 0.5, barY, 1, barH);

    // Bottom row: currency on the left, a small position readout on the right.
    const rowY = y + 47;
    if (player.wallet) this.drawMatter(ctx, player.wallet.get('matter'), barX, rowY);
    this.drawPosition(ctx, player, barX + barW, rowY);
  }

  /** "x ⌖ y", right-aligned at `right`. */
  private drawPosition(ctx: CanvasRenderingContext2D, player: Ship, right: number, cy: number): void {
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const color = 'rgba(127, 216, 255, 0.75)';
    const iconSize = 12;
    const gap = 4;
    ctx.fillStyle = color;
    const y = roundCoord(player.pos.y);
    ctx.fillText(y, right, cy);
    const iconX = right - ctx.measureText(y).width - gap - iconSize / 2;
    drawPositionIcon(ctx, iconX, cy, iconSize, 'rgba(127, 216, 255, 0.95)');
    ctx.fillText(roundCoord(player.pos.x), iconX - iconSize / 2 - gap, cy);
  }

  private drawMatter(ctx: CanvasRenderingContext2D, amount: number, x: number, cy: number): void {
    const now = performance.now();
    if (amount > this.shownMatter) this.matterPulseUntil = now + 250;
    this.shownMatter = amount;
    const pulse = Math.max(0, (this.matterPulseUntil - now) / 250);

    const iconR = 5.5 * (1 + pulse * 0.35);
    drawMatterBlob(ctx, x + 6, cy, iconR, 3, now / 1000);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pulse > 0 ? '#ffffff' : 'rgba(214, 219, 226, 0.9)';
    ctx.fillText(String(amount), x + 16, cy + 0.5);
  }

  private drawRespawnCountdown(ctx: CanvasRenderingContext2D, player: Ship, cx: number, cy: number): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = HUD.accent;
    ctx.shadowBlur = 12;
    ctx.fillStyle = 'rgba(232, 248, 255, 0.75)';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('SYSTEMS REBOOTING', cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(String(Math.ceil(player.frozenFor)), cx, cy + 36);
    ctx.restore();
  }
}

/** Placeholder pilot portrait: helmet silhouette in a round frame. Flashes red when hit. */
const drawAvatar = (ctx: CanvasRenderingContext2D, player: Ship, cx: number, cy: number, r: number): void => {
  const hurt = player.hitFlash > 0;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = hurt ? 'rgba(255, 77, 109, 0.35)' : 'rgba(127, 216, 255, 0.12)';
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = 'rgba(127, 216, 255, 0.55)';
  // Shoulders
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.95, r * 0.85, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Helmet
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.1, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
  // Visor
  ctx.fillStyle = '#0b1a33';
  ctx.beginPath();
  ctx.roundRect(cx - r * 0.34, cy - r * 0.22, r * 0.68, r * 0.24, r * 0.1);
  ctx.fill();
  ctx.fillStyle = 'rgba(127, 255, 212, 0.8)';
  ctx.fillRect(cx - r * 0.26, cy - r * 0.16, r * 0.2, r * 0.05);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = hurt ? '#ff4d6d' : HUD.accent;
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.restore();
};
