import { MINIMAP } from '../config/tuning';
import { length, scale, sub } from '../core/math';
import type { Faction, Ship } from '../world/Ship';
import type { World } from '../world/World';
import { drawStationBlip } from '../render/stations';
import { drawMinimapMarker } from '../render/missions';
import type { MissionMarker } from '../world/Missions';
import type { Station } from '../world/Station';

const BLIP_COLORS: Record<Faction, string> = {
  player: MINIMAP.playerColor,
  hostile: MINIMAP.hostileColor,
};

/**
 * Radar-style overview: its own simplified drawing (dots, not a zoomed-out
 * copy of the scene), centered on the player with north up. Things beyond
 * `rangeUnits` are pinned to the rim, dimmed, so you can still see which way
 * they are.
 */
export const drawMinimap = (
  ctx: CanvasRenderingContext2D,
  world: World,
  player: Ship,
  cx: number,
  cy: number,
  markers: readonly MissionMarker[],
  /** Whether the player knows about a station (hidden ones only show once found). */
  isKnown: (station: Station) => boolean,
): void => {
  const r = MINIMAP.radiusPx;
  const pxPerUnit = r / MINIMAP.rangeUnits;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(127, 216, 255, 0.45)';
  ctx.stroke();

  // Faint crosshair and half-range ring for orientation.
  ctx.strokeStyle = 'rgba(127, 216, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.moveTo(cx + r / 2, cy);
  ctx.arc(cx, cy, r / 2, 0, Math.PI * 2);
  ctx.stroke();

  const rim = r - 4;
  // Stations are landmarks: beyond range they stay pinned to the rim, dimmed.
  for (const station of world.stations) {
    // Mission givers (freighters) show only as their "!" marker.
    if (!isKnown(station) || station.kind === 'freighter') continue;
    let o = scale(sub(station.pos, player.pos), pxPerUnit);
    const d = length(o);
    const outside = d > rim - 4;
    if (outside) o = scale(o, (rim - 4) / d);
    ctx.globalAlpha = outside ? 0.55 : 1;
    drawStationBlip(ctx, station, cx + o.x, cy - o.y);
  }
  ctx.globalAlpha = 1;

  // Pickups: tiny dots, only when within range (no rim pinning — too noisy).
  ctx.fillStyle = MINIMAP.pickupColor;
  for (const pickup of world.pickups) {
    const o = scale(sub(pickup.pos, player.pos), pxPerUnit);
    if (length(o) > rim) continue;
    ctx.fillRect(cx + o.x - 1, cy - o.y - 1, 2, 2);
  }

  for (const ship of world.ships) {
    if (ship === player) continue;
    let offset = scale(sub(ship.pos, player.pos), pxPerUnit);
    const d = length(offset);
    const outside = d > rim;
    if (outside) offset = scale(offset, rim / d);
    ctx.globalAlpha = outside ? 0.45 : 1;
    ctx.fillStyle = BLIP_COLORS[ship.faction];
    ctx.beginPath();
    // World y is up, screen y is down.
    ctx.arc(cx + offset.x, cy - offset.y, outside ? 2 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mission markers: like stations, pinned to the rim when far away.
  for (const marker of markers) {
    let o = scale(sub(marker.pos, player.pos), pxPerUnit);
    const d = length(o);
    const outside = d > rim - 6;
    if (outside) o = scale(o, (rim - 6) / d);
    // Inside range, sit just above the station's own blip.
    drawMinimapMarker(ctx, marker.glyph, cx + o.x, cy - o.y - (outside ? 0 : 9));
  }

  ctx.globalAlpha = player.frozen ? 0.5 : 1;
  ctx.fillStyle = BLIP_COLORS.player;
  ctx.shadowColor = BLIP_COLORS.player;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};
