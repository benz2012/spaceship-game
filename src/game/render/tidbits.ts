import type { Camera } from '../engine/Camera';
import type { Tidbit } from '../world/Tidbit';

/** Draws one tidbit by its definition's `look`. */
export const drawTidbit = (ctx: CanvasRenderingContext2D, t: Tidbit, camera: Camera): void => {
  const p = camera.toScreen(t.pos);
  ctx.save();
  ctx.globalAlpha = t.opacity;
  ctx.translate(p.x, p.y);
  const r = t.radius * camera.pxPerUnit;
  if (t.def.look === 'starship') {
    // Flies nose-first along its path rather than tumbling.
    ctx.rotate(Math.atan2(t.driftVel.x, t.driftVel.y));
    drawStarship(ctx, t, r);
  } else {
    ctx.rotate(t.angle);
    if (t.def.look === 'asteroid') drawAsteroid(ctx, t, r);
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

/** A small courier ship, nose up (-y), with twin flickering engines. */
const drawStarship = (ctx: CanvasRenderingContext2D, t: Tidbit, r: number): void => {
  // Engine glow behind the nacelles.
  const flicker = 0.75 + 0.25 * Math.sin(t.age * 31 + t.seed);
  for (const side of [-1, 1]) {
    const x = side * r * 0.42;
    const g = ctx.createRadialGradient(x, r * 0.95, 0, x, r * 0.95, r * 0.45 * flicker);
    g.addColorStop(0, 'rgba(190, 225, 255, 0.95)');
    g.addColorStop(1, 'rgba(90, 150, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, r * 0.95, r * 0.45 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }
  // Nacelles.
  ctx.fillStyle = '#6f7787';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(side * r * 0.42 - r * 0.13, -r * 0.1, r * 0.26, r * 0.95, r * 0.08);
    ctx.fill();
  }
  // Swept wings joining them to the hull.
  ctx.fillStyle = '#8c94a3';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.35);
  ctx.lineTo(r * 0.55, r * 0.45);
  ctx.lineTo(r * 0.55, r * 0.7);
  ctx.lineTo(-r * 0.55, r * 0.7);
  ctx.lineTo(-r * 0.55, r * 0.45);
  ctx.closePath();
  ctx.fill();
  // Hull.
  ctx.fillStyle = '#d8dce4';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.26, -r * 0.4, r * 0.2, r * 0.75);
  ctx.lineTo(-r * 0.2, r * 0.75);
  ctx.quadraticCurveTo(-r * 0.26, -r * 0.4, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 46, 58, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Livery stripe and cockpit.
  ctx.fillStyle = '#c8553d';
  ctx.fillRect(-r * 0.19, r * 0.2, r * 0.38, r * 0.1);
  ctx.fillStyle = '#5fd0e8';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.45, r * 0.08, r * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
};
