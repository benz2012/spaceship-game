import type { Vec2 } from '../core/math';
import { randRange, seededRng } from '../core/rng';
import type { Camera } from '../engine/Camera';
import type { SpaceStation } from '../world/SpaceStation';

const CYAN = '127, 216, 255';

/** Static structure around a station, in world units relative to its center. Built once. */
interface StationLayout {
  ringSegments: { from: number; to: number }[];
  windows: { heading: number; lit: boolean; phase: number }[];
  pylons: number[];
  solar: { heading: number }[];
  dishHeading: number;
  towerHeading: number;
  containers: { at: Vec2; w: number; h: number; angle: number; color: string }[];
  shuttles: { r: number; speed: number; phase: number }[];
}

const layouts = new WeakMap<SpaceStation, StationLayout>();

const layoutFor = (station: SpaceStation): StationLayout => {
  let layout = layouts.get(station);
  if (layout) return layout;
  const rng = seededRng(Math.round(station.pos.x * 31 + station.pos.y * 97 + 3));
  const R = station.radius;
  const TAU = Math.PI * 2;

  const ringSegments = [];
  for (let i = 0; i < 8; i++) ringSegments.push({ from: (i / 8) * TAU + 0.06, to: ((i + 1) / 8) * TAU - 0.06 });

  const windows = [];
  for (let h = 0; h < TAU; h += 0.11) windows.push({ heading: h, lit: rng() < 0.6, phase: rng() * 20 });

  const containerColors = ['#d9822b', '#3fa7a0', '#8d99ae', '#c9b458'];
  const containers = [];
  const base = 1.62 * Math.PI; // cluster to the west-northwest
  for (let i = 0; i < 8; i++) {
    const heading = base + (i % 4) * 0.07;
    const r = R + 1.25 + Math.floor(i / 4) * 0.2;
    containers.push({
      at: { x: Math.sin(heading) * r, y: Math.cos(heading) * r },
      w: 0.22,
      h: 0.13,
      angle: heading,
      color: containerColors[Math.floor(rng() * containerColors.length)],
    });
  }

  const shuttles = [];
  for (let i = 0; i < 3; i++) shuttles.push({ r: R + randRange(rng, 1.5, 2.1), speed: randRange(rng, 0.08, 0.16) * (i % 2 ? -1 : 1), phase: rng() * TAU });

  layout = {
    ringSegments,
    windows,
    pylons: [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI),
    solar: [{ heading: 0.55 * Math.PI }, { heading: 1.55 * Math.PI }],
    // North-east, away from the name plate under the station.
    dishHeading: 0.32 * Math.PI,
    towerHeading: 0.08 * Math.PI,
    containers,
    shuttles,
  };
  layouts.set(station, layout);
  return layout;
};

export const drawSpaceStation = (ctx: CanvasRenderingContext2D, station: SpaceStation, camera: Camera, time: number): void => {
  const c = camera.toScreen(station.pos);
  const ppu = camera.pxPerUnit;
  const R = station.radius * ppu;
  const docked = station.docked.size > 0;
  const L = layoutFor(station);
  /** Point at a heading (0 = north, clockwise) and distance (units) from the center, in screen px. */
  const polar = (heading: number, r: number): Vec2 => ({ x: c.x + Math.sin(heading) * r * ppu, y: c.y - Math.cos(heading) * r * ppu });
  /** Canvas arc angle for a heading. */
  const arcAngle = (heading: number): number => heading - Math.PI / 2;

  ctx.save();

  // --- Outer structures (drawn first so the habitat ring overlaps their roots) ---

  // Solar arrays: a truss with panel wings on both sides.
  for (const s of L.solar) {
    const a = polar(s.heading, station.radius + 0.9);
    const b = polar(s.heading, station.radius + 3.1);
    ctx.strokeStyle = '#7d8aa3';
    ctx.lineWidth = 0.07 * ppu;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const p = polar(s.heading, station.radius + 1.25 + i * 0.5);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(s.heading);
      for (const side of [-1, 1]) {
        const x = side > 0 ? 0.08 * ppu : -0.58 * ppu;
        ctx.fillStyle = '#1d3557';
        ctx.fillRect(x, -0.2 * ppu, 0.5 * ppu, 0.4 * ppu);
        ctx.strokeStyle = '#4f7cac';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, -0.2 * ppu, 0.5 * ppu, 0.4 * ppu);
        ctx.beginPath();
        ctx.moveTo(x + 0.25 * ppu, -0.2 * ppu);
        ctx.lineTo(x + 0.25 * ppu, 0.2 * ppu);
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 0.5 * ppu, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Dish antenna on a short mast.
  {
    const m0 = polar(L.dishHeading, station.radius + 0.95);
    const m1 = polar(L.dishHeading, station.radius + 1.6);
    ctx.strokeStyle = '#9fb0c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m0.x, m0.y);
    ctx.lineTo(m1.x, m1.y);
    ctx.stroke();
    const sweep = Math.sin(time * 0.4) * 0.3;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(m1.x, m1.y, 0.4 * ppu, arcAngle(L.dishHeading + sweep) - 1.1, arcAngle(L.dishHeading + sweep) + 1.1);
    ctx.stroke();
  }

  // Comms tower with a blinking red beacon.
  {
    const t0 = polar(L.towerHeading, station.radius + 0.95);
    const t1 = polar(L.towerHeading, station.radius + 2.2);
    ctx.strokeStyle = '#9fb0c8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.stroke();
    for (let i = 1; i < 4; i++) {
      const p = polar(L.towerHeading, station.radius + 0.95 + i * 0.3);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(L.towerHeading);
      ctx.fillStyle = '#9fb0c8';
      ctx.fillRect(-0.12 * ppu, -1, 0.24 * ppu, 2);
      ctx.restore();
    }
    if (Math.sin(time * 2.5) > 0) {
      ctx.fillStyle = '#ff4d6d';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(t1.x, t1.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Cargo containers stacked outside the ring.
  for (const k of L.containers) {
    const p = { x: c.x + k.at.x * ppu, y: c.y - k.at.y * ppu };
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(k.angle);
    ctx.fillStyle = k.color;
    ctx.fillRect((-k.w / 2) * ppu, (-k.h / 2) * ppu, k.w * ppu, k.h * ppu);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect((-k.w / 2) * ppu, (-k.h / 2) * ppu, k.w * ppu, k.h * ppu);
    ctx.restore();
  }

  // --- Habitat ring with lit windows ---
  const ringR = (station.radius + 0.7) * ppu;
  ctx.lineWidth = 0.4 * ppu;
  ctx.strokeStyle = '#2b3954';
  for (const seg of L.ringSegments) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, ringR, arcAngle(seg.from), arcAngle(seg.to));
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#8fa3c0';
  for (const r of [ringR - 0.2 * ppu, ringR + 0.2 * ppu]) {
    for (const seg of L.ringSegments) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, arcAngle(seg.from), arcAngle(seg.to));
      ctx.stroke();
    }
  }
  for (const w of L.windows) {
    if (!w.lit || Math.sin(time * 0.3 + w.phase) < -0.8) continue;
    const p = polar(w.heading, station.radius + 0.7);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
  }

  // Docking pylons reaching in over the pad, with lights at the tips.
  for (const h of L.pylons) {
    const a = polar(h, station.radius + 0.5);
    const b = polar(h, station.radius - 0.45);
    ctx.strokeStyle = '#5d6f8f';
    ctx.lineWidth = 0.16 * ppu;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = '#9fb0c8';
    ctx.lineWidth = 1;
    ctx.stroke();
    const on = Math.sin(time * 3 + h * 2) > -0.2;
    ctx.fillStyle = on ? `rgb(${CYAN})` : `rgba(${CYAN}, 0.3)`;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Docking pad ---
  const pad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R);
  pad.addColorStop(0, `rgba(${CYAN}, ${docked ? 0.14 : 0.08})`);
  pad.addColorStop(1, `rgba(${CYAN}, 0.02)`);
  ctx.fillStyle = pad;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
  ctx.fill();

  // Hexagonal emblem and landing chevrons.
  ctx.strokeStyle = `rgba(${CYAN}, 0.16)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const p = polar((i / 6) * Math.PI * 2, station.radius * 0.28);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const h = (i / 4) * Math.PI * 2;
    const tip = polar(h, station.radius * 0.5);
    const l = polar(h - 0.12, station.radius * 0.62);
    const r = polar(h + 0.12, station.radius * 0.62);
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(r.x, r.y);
    ctx.stroke();
  }

  ctx.setLineDash([6, 10]);
  ctx.lineDashOffset = time * 10;
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${CYAN}, 0.25)`;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R * 0.85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(${CYAN}, ${docked ? 0.9 : 0.45})`;
  ctx.shadowColor = `rgb(${CYAN})`;
  ctx.shadowBlur = docked ? 14 : 0;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Shuttles drifting around the station.
  for (const s of L.shuttles) {
    const h = s.phase + time * s.speed;
    const p = polar(h, s.r);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(h + (s.speed > 0 ? Math.PI / 2 : -Math.PI / 2));
    ctx.fillStyle = '#d6dde8';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(3, 3);
    ctx.lineTo(-3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(-1, 3, 2, 2);
    ctx.restore();
  }

  ctx.restore();

  // Name plate below the circle, facing arrivals from the south.
  const title = camera.toScreen({ x: station.pos.x, y: station.pos.y - station.radius - 1.45 });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(${CYAN}, ${docked ? 1 : 0.85})`;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(station.name.toUpperCase(), title.x, title.y);
  ctx.fillStyle = 'rgba(232, 248, 255, 0.65)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('DOCK FOR UPGRADES', title.x, title.y + 15);
  ctx.restore();
};
