import { GOVERNED_NAME } from '../config/lore';
import type { Camera } from '../engine/Camera';
import type { TradingHub } from '../world/TradingHub';

const GOLD = '243, 217, 139';
const TAU = Math.PI * 2;

/**
 * Vestaguard architecture: clean, white and gold, and symmetrical. A
 * gold-lit core (the trading floor) on eight spokes to a slowly turning
 * habitat ring, four docking pylons beyond it, and traffic coming and going.
 */
export const drawTradingHub = (ctx: CanvasRenderingContext2D, hub: TradingHub, camera: Camera, time: number): void => {
  const ppu = camera.pxPerUnit;
  const c = camera.toScreen(hub.pos);
  const R = hub.radius * ppu;
  const docked = hub.docked.size > 0;
  /** Screen point at a canvas angle and a distance in units from the center. */
  const at = (angle: number, r: number) => ({ x: c.x + Math.cos(angle) * r * ppu, y: c.y + Math.sin(angle) * r * ppu });

  ctx.save();

  // Docking pylons on the diagonals, with blinking pads.
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i / 4) + Math.PI / 4;
    const from = at(a, 3.1);
    const to = at(a, 4.3);
    ctx.strokeStyle = '#c9cfd8';
    ctx.lineWidth = 0.14 * ppu;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.fillStyle = '#e9edf2';
    ctx.beginPath();
    ctx.arc(to.x, to.y, 0.2 * ppu, 0, TAU);
    ctx.fill();
    if ((time + i * 0.4) % 1.6 < 0.2) {
      ctx.fillStyle = `rgb(${GOLD})`;
      ctx.shadowColor = `rgb(${GOLD})`;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(to.x, to.y, 0.07 * ppu, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Habitat ring: a band of panels, turning slowly, with lit windows.
  const spin = time * 0.05;
  ctx.lineWidth = 0.42 * ppu;
  ctx.strokeStyle = '#dfe4ea';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 3 * ppu, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(120, 128, 140, 0.6)';
  for (let i = 0; i < 24; i++) {
    const a = spin + (TAU * i) / 24;
    const p1 = at(a, 2.79);
    const p2 = at(a, 3.21);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    const w = at(a + TAU / 48, 3);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 236, 180, 0.95)' : 'rgba(255, 236, 180, 0.45)';
    ctx.fillRect(w.x - 1.5, w.y - 1.5, 3, 3);
  }

  // Spokes.
  ctx.strokeStyle = '#b9c1cc';
  ctx.lineWidth = 0.09 * ppu;
  for (let i = 0; i < 8; i++) {
    const a = spin + (TAU * i) / 8;
    const p1 = at(a, 1.35);
    const p2 = at(a, 2.8);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  // Core: a white octagon with gold trim around the lit trading floor.
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const p = at((TAU * i) / 8 + Math.PI / 8, 1.45);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = '#eef1f5';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(${GOLD}, 0.95)`;
  ctx.stroke();
  // Inner trim ring of the octagon.
  ctx.strokeStyle = 'rgba(150, 158, 170, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 1.12 * ppu, 0, TAU);
  ctx.stroke();

  // The trading floor: a lit gold disc laid out like a compass, stalls lit around its rim.
  const floor = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 0.95 * ppu);
  floor.addColorStop(0, 'rgba(255, 244, 214, 1)');
  floor.addColorStop(0.7, `rgba(${GOLD}, 0.9)`);
  floor.addColorStop(1, 'rgba(196, 160, 80, 0.9)');
  ctx.fillStyle = floor;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 0.95 * ppu, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 108, 40, 0.45)';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const p1 = at(a, 0.32);
    const p2 = at(a, i % 2 ? 0.8 : 0.92);
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  }
  ctx.moveTo(c.x + 0.32 * ppu, c.y);
  ctx.arc(c.x, c.y, 0.32 * ppu, 0, TAU);
  ctx.moveTo(c.x + 0.62 * ppu, c.y);
  ctx.arc(c.x, c.y, 0.62 * ppu, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const p = at((TAU * i) / 24 + time * 0.02, 1.02);
    ctx.fillStyle = (i + Math.floor(time * 2)) % 6 === 0 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 226, 150, 0.7)';
    ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
  }
  // A small spire at the very center.
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = `rgb(${GOLD})`;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 0.12 * ppu, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Docking circle.
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(${GOLD}, ${docked ? 0.9 : 0.45})`;
  ctx.shadowColor = `rgb(${GOLD})`;
  ctx.shadowBlur = docked ? 14 : 0;
  ctx.beginPath();
  ctx.arc(c.x, c.y, R, 0, TAU);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Traffic: shuttles flying out along each pylon and back.
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i / 4) + Math.PI / 4;
    const t = ((time * 0.12 + i * 0.37) % 2) - 1; // -1..1
    const outward = t > 0;
    const r = 4.5 + Math.abs(t) * 3;
    const p = at(a, r);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(a + (outward ? Math.PI / 2 : -Math.PI / 2));
    ctx.globalAlpha = 1 - Math.abs(t) * 0.7;
    ctx.fillStyle = '#f2f4f8';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(3, 3);
    ctx.lineTo(-3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgb(${GOLD})`;
    ctx.fillRect(-1, 3, 2, 2);
    ctx.restore();
  }

  ctx.restore();

  // Name plate below the circle.
  const title = camera.toScreen({ x: hub.pos.x, y: hub.pos.y - hub.radius - 0.55 });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgba(${GOLD}, ${docked ? 1 : 0.9})`;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(hub.name.toUpperCase(), title.x, title.y);
  ctx.fillStyle = 'rgba(232, 236, 244, 0.6)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(`${GOVERNED_NAME.toUpperCase()} TRADING HUB`, title.x, title.y + 15);
  ctx.restore();
};
