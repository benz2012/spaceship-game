import { MINIMAP } from '../config/tuning';
import { fromHeading, type Vec2 } from '../core/math';
import { randRange, seededRng, type Rng } from '../core/rng';
import type { Camera } from '../engine/Camera';
import type { RepairOutpost } from '../world/RepairOutpost';
import type { SpaceStation } from '../world/SpaceStation';
import type { Station } from '../world/Station';
import { drawMatterBlob } from './matter';
import { drawSpaceStation } from './spaceStation';
import { drawFreighter } from './freighter';
import { drawTradingHub } from './tradingHub';
import type { Freighter } from '../world/Freighter';
import type { TradingHub } from '../world/TradingHub';

const MINT = '94, 255, 200';

/** Draws any station by kind. */
export const drawStation = (ctx: CanvasRenderingContext2D, station: Station, camera: Camera, time: number): void => {
  if (station.kind === 'repairOutpost') drawRepairOutpost(ctx, station as RepairOutpost, camera, time);
  else if (station.kind === 'spaceStation') drawSpaceStation(ctx, station as SpaceStation, camera, time);
  else if (station.kind === 'freighter') drawFreighter(ctx, station as Freighter, camera, time);
  else if (station.kind === 'tradingHub') drawTradingHub(ctx, station as TradingHub, camera, time);
};

// --- Repair outpost -----------------------------------------------------------

/** Decorative bits around the outpost, in world units relative to its center. */
interface OutpostLayout {
  modules: { at: Vec2; w: number; h: number; angle: number; light: number }[];
  cranes: { base: Vec2; elbow: Vec2; tip: Vec2 }[];
  bots: { r: number; speed: number; phase: number }[];
}

const layouts = new WeakMap<RepairOutpost, OutpostLayout>();

const layoutFor = (outpost: RepairOutpost): OutpostLayout => {
  let layout = layouts.get(outpost);
  if (!layout) {
    // Seeded by position so the same outpost always looks the same.
    layout = buildLayout(seededRng(Math.round(outpost.pos.x * 73 + outpost.pos.y * 151 + 7)), outpost.radius);
    layouts.set(outpost, layout);
  }
  return layout;
};

const buildLayout = (rng: Rng, R: number): OutpostLayout => {
  const modules: OutpostLayout['modules'] = [];
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + randRange(rng, -0.15, 0.15);
    modules.push({
      at: { ...scaleVec(fromHeading(angle), R + randRange(rng, 0.2, 0.45)) },
      w: randRange(rng, 0.14, 0.3),
      h: randRange(rng, 0.08, 0.15),
      angle,
      light: rng() * 10,
    });
  }
  const cranes: OutpostLayout['cranes'] = [];
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI * 2 + randRange(rng, -0.2, 0.2);
    const side = rng() < 0.5 ? -0.25 : 0.25;
    cranes.push({
      base: scaleVec(fromHeading(a), R + 0.3),
      elbow: scaleVec(fromHeading(a + side * 0.4), R - 0.1),
      tip: scaleVec(fromHeading(a + side * 0.55), R - 0.45),
    });
  }
  const bots: OutpostLayout['bots'] = [];
  for (let i = 0; i < 6; i++) {
    bots.push({ r: R + randRange(rng, -0.1, 0.25), speed: randRange(rng, 0.25, 0.6) * (rng() < 0.5 ? -1 : 1), phase: rng() * Math.PI * 2 });
  }
  return { modules, cranes, bots };
};

const scaleVec = (v: Vec2, s: number): Vec2 => ({ x: v.x * s, y: v.y * s });

const drawRepairOutpost = (ctx: CanvasRenderingContext2D, outpost: RepairOutpost, camera: Camera, time: number): void => {
  const c = camera.toScreen(outpost.pos);
  const ppu = camera.pxPerUnit;
  const R = outpost.radius * ppu;
  const active = outpost.servicing.size > 0;
  const layout = layoutFor(outpost);
  // World offset (y up) → screen point.
  const at = (v: Vec2): Vec2 => ({ x: c.x + v.x * ppu, y: c.y - v.y * ppu });

  ctx.save();

  // Landing pad
  const pad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R);
  pad.addColorStop(0, `rgba(${MINT}, ${active ? 0.16 : 0.09})`);
  pad.addColorStop(1, `rgba(${MINT}, 0.02)`);
  ctx.fillStyle = pad;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
  ctx.fill();

  // Faint repair cross in the middle
  ctx.fillStyle = `rgba(${MINT}, 0.12)`;
  const arm = R * 0.22;
  const thick = R * 0.08;
  ctx.fillRect(c.x - arm, c.y - thick, arm * 2, thick * 2);
  ctx.fillRect(c.x - thick, c.y - arm, thick * 2, arm * 2);

  // Rotating inner dashes
  ctx.setLineDash([4, 8]);
  ctx.lineDashOffset = -time * 12;
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${MINT}, 0.25)`;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R * 0.8, 0, Math.PI * 2);
  ctx.stroke();

  // Girder ring around the outside
  ctx.setLineDash([2, 3]);
  ctx.lineDashOffset = 0;
  ctx.strokeStyle = 'rgba(120, 136, 160, 0.6)';
  ctx.beginPath();
  ctx.arc(c.x, c.y, R + 0.12 * ppu, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Service boundary
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(${MINT}, ${active ? 0.85 : 0.4})`;
  ctx.shadowColor = `rgb(${MINT})`;
  ctx.shadowBlur = active ? 12 : 0;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Modules with blinking lights
  for (const m of layout.modules) {
    const p = at(m.at);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(m.angle);
    ctx.fillStyle = '#34405a';
    ctx.strokeStyle = '#8fa3c0';
    ctx.lineWidth = 0.75;
    ctx.fillRect((-m.w / 2) * ppu, (-m.h / 2) * ppu, m.w * ppu, m.h * ppu);
    ctx.strokeRect((-m.w / 2) * ppu, (-m.h / 2) * ppu, m.w * ppu, m.h * ppu);
    if (Math.sin(time * 3 + m.light) > 0.6) {
      ctx.fillStyle = m.light > 5 ? '#ff6b6b' : `rgb(${MINT})`;
      ctx.fillRect(-1, -1, 2, 2);
    }
    ctx.restore();
  }

  // Cranes reaching over the pad
  ctx.strokeStyle = '#7d8aa3';
  ctx.lineWidth = 1.25;
  for (const cr of layout.cranes) {
    const b = at(cr.base);
    const e = at(cr.elbow);
    const t = at(cr.tip);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(e.x, e.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.fillStyle = '#9fb0c8';
    ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
  }

  // Repair beams from crane tips to ships being serviced
  if (active) {
    ctx.lineWidth = 1.5;
    for (const ship of outpost.servicing) {
      const s = camera.toScreen(ship.pos);
      layout.cranes.forEach((cr, i) => {
        ctx.strokeStyle = `rgba(${MINT}, ${0.35 + 0.35 * Math.abs(Math.sin(time * 9 + i * 1.7))})`;
        const t = at(cr.tip);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      });
    }
  }

  // Progress toward the next conversion, as a ring filling around the ship.
  for (const ship of outpost.servicing) {
    const s = camera.toScreen(ship.pos);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${MINT}, 0.18)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, (ship.radius + 0.3) * ppu, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgb(${MINT})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, (ship.radius + 0.3) * ppu, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * outpost.progressOf(ship));
    ctx.stroke();
  }

  // Little drones circling the outpost
  ctx.fillStyle = '#ffd166';
  for (const bot of layout.bots) {
    const p = at(scaleVec(fromHeading(bot.phase + time * bot.speed), bot.r));
    ctx.fillRect(p.x - 1.25, p.y - 1.25, 2.5, 2.5);
  }

  ctx.restore();
  drawRepairOutpostLabel(ctx, outpost, camera, active, time);
};

/**
 * Price tag just below the circle (players arrive from spawn, to the south):
 * "REPAIR OUTPOST" then "(blob) 1 → 1 HULL": the exchange rate. How fast it
 * converts is left for the player to discover.
 */
const drawRepairOutpostLabel = (ctx: CanvasRenderingContext2D, outpost: RepairOutpost, camera: Camera, active: boolean, time: number): void => {
  const heal = outpost.stats.get('healthPerMatter');
  const fmt = (n: number): string => String(Number(n.toFixed(2)));
  const text = `1 → ${fmt(heal)} HULL`;

  const title = camera.toScreen({ x: outpost.pos.x, y: outpost.pos.y - outpost.radius - 0.75 });
  const line = camera.toScreen({ x: outpost.pos.x, y: outpost.pos.y - outpost.radius - 1.07 });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(${MINT}, ${active ? 1 : 0.75})`;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('REPAIR OUTPOST', title.x, title.y);

  ctx.font = '11px system-ui, sans-serif';
  const w = ctx.measureText(text).width;
  const iconR = 5;
  const startX = line.x - (w + iconR * 2 + 4) / 2;
  drawMatterBlob(ctx, startX + iconR, line.y, iconR, 5, time);
  ctx.textAlign = 'left';
  ctx.fillStyle = `rgba(232, 248, 255, ${active ? 0.95 : 0.7})`;
  ctx.fillText(text, startX + iconR * 2 + 4, line.y + 0.5);
  ctx.restore();
};

/**
 * Minimap marker for stations: small green square for repair outposts,
 * cyan diamond for space stations, gold hexagon for trading hubs, amber bar
 * for freighters.
 */
export const drawStationBlip = (ctx: CanvasRenderingContext2D, station: Station, x: number, y: number): void => {
  ctx.lineWidth = 1.5;
  if (station.kind === 'tradingHub') {
    ctx.strokeStyle = MINIMAP.tradingHubColor;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = x + Math.cos(a) * 5.5;
      const py = y + Math.sin(a) * 5.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    return;
  }
  if (station.kind === 'freighter') {
    ctx.fillStyle = MINIMAP.freighterColor;
    ctx.fillRect(x - 4, y - 1.5, 8, 3);
    return;
  }
  if (station.kind === 'spaceStation') {
    ctx.strokeStyle = MINIMAP.spaceStationColor;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x, y + 5);
    ctx.lineTo(x - 5, y);
    ctx.closePath();
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = MINIMAP.stationColor;
  ctx.strokeRect(x - 3, y - 3, 6, 6);
};
