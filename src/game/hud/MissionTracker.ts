import { HUD } from '../config/tuning';
import type { MissionHud } from '../world/Missions';

const YELLOW = '255, 209, 102';
const RED = '255, 77, 109';

/**
 * Compact panel under the status panel while a mission is active: its
 * title, cargo integrity as cells, and progress along the route.
 */
export const drawMissionTracker = (ctx: CanvasRenderingContext2D, m: MissionHud, x: number, y: number, w: number): void => {
  const h = 42;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = HUD.panelFill;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${YELLOW}, 0.5)`;
  ctx.stroke();

  const pad = 12;
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = `rgb(${YELLOW})`;
  ctx.fillText(m.title.toUpperCase(), x + pad, y + 16);
  // Time left, top right: red and larger in the last 15 seconds.
  const urgent = m.timeLeft <= 15;
  ctx.textAlign = 'right';
  ctx.font = urgent ? 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace' : 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = urgent ? `rgb(${RED})` : 'rgba(232, 248, 255, 0.85)';
  ctx.fillText(formatClock(m.timeLeft), x + w - pad, y + 18);

  // Cargo: one cell per hit it can take.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(232, 248, 255, 0.7)';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('CARGO', x + pad, y + 31);
  const cellsX = x + pad + 40;
  const cellW = 9;
  const low = m.cargo / m.cargoMax <= 0.34;
  for (let i = 0; i < m.cargoMax; i++) {
    ctx.fillStyle = i < m.cargo ? (low ? `rgb(${RED})` : `rgb(${YELLOW})`) : 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(cellsX + i * (cellW + 3), y + 24, cellW, 8);
  }

  // Route progress along the bottom edge.
  const barX = x + pad;
  const barW = w - pad * 2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(barX, y + h - 5, barW, 2);
  ctx.fillStyle = `rgb(${YELLOW})`;
  ctx.fillRect(barX, y + h - 5, barW * m.progress, 2);
  ctx.restore();
};

/** Seconds as m:ss, rounding up so it reads 0:00 only once time is out. */
export const formatClock = (seconds: number): string => {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Red glow around the screen edges and a countdown while off the route. */
export const drawOffRouteWarning = (ctx: CanvasRenderingContext2D, m: MissionHud, width: number, height: number, time: number): void => {
  const left = Math.max(0, m.graceSeconds - m.outsideFor);
  const pulse = 0.65 + 0.35 * Math.sin(time * 10);
  ctx.save();
  const r = Math.hypot(width, height) / 2;
  const glow = ctx.createRadialGradient(width / 2, height / 2, r * 0.55, width / 2, height / 2, r);
  glow.addColorStop(0, `rgba(${RED}, 0)`);
  glow.addColorStop(1, `rgba(${RED}, ${0.4 * pulse})`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height * 0.3;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = `rgb(${RED})`;
  ctx.shadowBlur = 12;
  ctx.fillStyle = `rgb(${RED})`;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('RETURN TO THE ROUTE', cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(left.toFixed(1), cx, cy + 36);
  ctx.restore();
};
