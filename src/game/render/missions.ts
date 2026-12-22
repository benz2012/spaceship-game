import { MINIMAP } from '../config/tuning';
import { headingOf, sub, type Vec2 } from '../core/math';
import type { Camera } from '../engine/Camera';
import type { MissionMarker } from '../world/Missions';
import type { Route } from '../world/Route';

const YELLOW = '255, 209, 102';
const RED = '255, 77, 109';

/**
 * The mission route: a softly lit band with dashed edges that flow toward
 * the destination, and faint chevrons down the middle pointing the way.
 * Turns red while the ship is outside it.
 */
export const drawRoute = (ctx: CanvasRenderingContext2D, route: Route, camera: Camera, time: number, warning: boolean): void => {
  const rgb = warning ? RED : YELLOW;
  const { right, left } = route.edges();
  const r = right.map((p) => camera.toScreen(p));
  const l = left.map((p) => camera.toScreen(p));

  ctx.save();
  ctx.beginPath();
  r.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  for (let i = l.length - 1; i >= 0; i--) ctx.lineTo(l[i].x, l[i].y);
  ctx.closePath();
  ctx.fillStyle = `rgba(${rgb}, ${warning ? 0.09 : 0.06})`;
  ctx.fill();

  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 18;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(${rgb}, ${warning ? 0.75 : 0.45})`;
  for (const edge of [r, l]) {
    ctx.beginPath();
    edge.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Chevrons every few units, drifting forward.
  const spacing = 3;
  const size = 0.28 * camera.pxPerUnit;
  const { width, height } = ctx.canvas;
  ctx.strokeStyle = `rgba(${rgb}, 0.32)`;
  ctx.lineWidth = 2;
  for (let s = (time * 1.5) % spacing; s < route.length - 4; s += spacing) {
    const p = camera.toScreen(route.at(s));
    if (p.x < -20 || p.y < -20 || p.x > width + 20 || p.y > height + 20) continue;
    const d = route.directionAt(s);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(d.x, d.y));
    ctx.beginPath();
    ctx.moveTo(-size, size * 0.35);
    ctx.lineTo(0, -size * 0.45);
    ctx.lineTo(size, size * 0.35);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
};

/** A big bobbing "!" or "?" over a station. */
export const drawMissionMarker = (ctx: CanvasRenderingContext2D, marker: MissionMarker, camera: Camera, time: number): void => {
  const p = camera.toScreen({ x: marker.pos.x, y: marker.pos.y + marker.lift + Math.sin(time * 2.5) * 0.12 });
  ctx.save();
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(40, 26, 0, 0.85)';
  ctx.strokeText(marker.glyph, p.x, p.y);
  ctx.shadowColor = `rgb(${YELLOW})`;
  ctx.shadowBlur = 14;
  ctx.fillStyle = `rgb(${YELLOW})`;
  ctx.fillText(marker.glyph, p.x, p.y);
  ctx.restore();
};

/** A small "!" or "?" for the minimap. */
export const drawMinimapMarker = (ctx: CanvasRenderingContext2D, glyph: string, x: number, y: number): void => {
  ctx.save();
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(glyph, x, y);
  ctx.fillStyle = MINIMAP.missionColor;
  ctx.fillText(glyph, x, y);
  ctx.restore();
};

/** Red arrow just off the ship pointing back to the route. */
export const drawBackArrow = (ctx: CanvasRenderingContext2D, from: Vec2, to: Vec2, camera: Camera, time: number): void => {
  const h = headingOf(sub(to, from));
  const p = camera.toScreen(from);
  const r = 1.1 * camera.pxPerUnit + Math.sin(time * 8) * 3;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(h);
  ctx.translate(0, -r);
  ctx.fillStyle = `rgba(${RED}, 0.9)`;
  ctx.shadowColor = `rgb(${RED})`;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(8, 5);
  ctx.lineTo(0, 1);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};
