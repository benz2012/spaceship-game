import type { Camera } from '../engine/Camera';
import type { Tidbit } from '../world/Tidbit';

/** Draws one tidbit by its definition's `look`. */
export const drawTidbit = (ctx: CanvasRenderingContext2D, t: Tidbit, camera: Camera): void => {
  const p = camera.toScreen(t.pos);
  ctx.save();
  ctx.globalAlpha = t.opacity;
  ctx.translate(p.x, p.y);
  ctx.rotate(t.angle);
  if (t.def.look === 'asteroid') drawAsteroid(ctx, t, t.radius * camera.pxPerUnit);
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
