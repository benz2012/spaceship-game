import type { Camera } from '../engine/Camera';
import type { Tidbit } from '../world/Tidbit';

/** Draws one tidbit by its definition's `look`. */
export const drawTidbit = (ctx: CanvasRenderingContext2D, t: Tidbit, camera: Camera): void => {
  const p = camera.toScreen(t.pos, t.def.parallax);
  ctx.save();
  ctx.globalAlpha = t.opacity * t.def.opacity;
  ctx.translate(p.x, p.y);
  const r = t.radius * camera.pxPerUnit;
  if (t.def.look === 'starship') {
    // Flies nose-first along its path rather than tumbling.
    ctx.rotate(Math.atan2(t.driftVel.x, t.driftVel.y));
    drawStarship(ctx, t, r);
  } else {
    ctx.rotate(t.angle);
    if (t.def.look === 'asteroid') drawAsteroid(ctx, t, r);
    else if (t.def.look === 'boost') drawBoost(ctx, t, r);
    else drawSatellite(ctx, t, r);
  }
  ctx.restore();
};

/** Repeatable pseudo-random numbers from a tidbit's seed, so its shape never changes. */
const seeded = (seed: number) => {
  let s = Math.floor(seed * 9301) % 233280;
  return (): number => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

/** A lumpy grey-brown rock with a couple of craters and a lit edge. */
const drawAsteroid = (ctx: CanvasRenderingContext2D, t: Tidbit, r: number): void => {
  const rng = seeded(t.seed);
  const n = 9;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.78 + rng() * 0.3;
    if (i === 0) ctx.moveTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
    else ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  ctx.closePath();
  const flash = t.hitFlash > 0;
  const fill = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 1.1);
  fill.addColorStop(0, flash ? '#ffffff' : '#a79b8a');
  fill.addColorStop(1, flash ? '#ffffff' : '#5c544a');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 204, 188, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = 'rgba(40, 34, 28, 0.45)';
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * r * 0.45;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.12 + rng() * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }
};

/** A boxy satellite with two solar wings, a small dish and a blinking beacon. */
const drawSatellite = (ctx: CanvasRenderingContext2D, t: Tidbit, r: number): void => {
  // Solar wings on a strut through the body.
  ctx.strokeStyle = '#8a93a3';
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath();
  ctx.moveTo(-r * 1.05, 0);
  ctx.lineTo(r * 1.05, 0);
  ctx.stroke();
  for (const side of [-1, 1]) {
    const x0 = side > 0 ? r * 0.38 : -r * 1.05;
    const w = r * 0.67;
    const h = r * 0.42;
    ctx.fillStyle = '#2f4f86';
    ctx.fillRect(x0, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(150, 190, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, -h / 2, w, h);
    ctx.beginPath();
    for (let i = 1; i < 3; i++) {
      ctx.moveTo(x0 + (w * i) / 3, -h / 2);
      ctx.lineTo(x0 + (w * i) / 3, h / 2);
    }
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w, 0);
    ctx.stroke();
  }
  // Body.
  const b = r * 0.3;
  ctx.fillStyle = '#c9b27a';
  ctx.fillRect(-b, -b, b * 2, b * 2);
  ctx.strokeStyle = 'rgba(80, 64, 32, 0.8)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-b, -b, b * 2, b * 2);
  // Dish on a short mast.
  ctx.strokeStyle = '#b9c0cc';
  ctx.beginPath();
  ctx.moveTo(0, -b);
  ctx.lineTo(0, -b - r * 0.25);
  ctx.stroke();
  ctx.fillStyle = '#dfe4ec';
  ctx.beginPath();
  ctx.ellipse(0, -b - r * 0.3, r * 0.22, r * 0.09, 0, Math.PI, 0);
  ctx.fill();
  // Beacon: a short red blink every 1.6 s.
  if ((t.age + t.seed) % 1.6 < 0.18) {
    ctx.fillStyle = '#ff4d4d';
    ctx.shadowColor = '#ff4d4d';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(0, b * 0.9, Math.max(1.2, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
};

/**
 * A plain triangle ship, nose up (-y): the same shape as the shuttles around
 * Adiaphoron (drawn there at r = 4.5 px), scaled to this tidbit's size.
 */
const drawStarship = (ctx: CanvasRenderingContext2D, _t: Tidbit, r: number): void => {
  const k = r / 4.5;
  ctx.scale(k, k);
  ctx.fillStyle = '#d6dde8';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(3, 3);
  ctx.lineTo(-3, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8a3d';
  ctx.fillRect(-1, 3, 2, 2);
};

/** A pulsing orb of electric blue with sparks circling it: fly through for speed. */
const drawBoost = (ctx: CanvasRenderingContext2D, t: Tidbit, r: number): void => {
  const pulse = 1 + 0.12 * Math.sin(t.age * 6 + t.seed);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2 * pulse);
  glow.addColorStop(0, 'rgba(111, 242, 255, 0.55)');
  glow.addColorStop(1, 'rgba(111, 242, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.2 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const core = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 0, 0, 0, r * pulse);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.45, '#9ff7ff');
  core.addColorStop(1, '#2fa9e0');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Three sparks on a slow orbit (the tidbit itself already spins).
  ctx.fillStyle = '#e6fdff';
  for (let i = 0; i < 3; i++) {
    const a = t.age * 3 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6, Math.max(1, r * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
};
