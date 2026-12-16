/**
 * A blob of Matter: dull grey, almost round, gently wobbling. Shared by the
 * world renderer and the HUD counter icon. `r` is in pixels.
 */
export const drawMatterBlob = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, time: number): void => {
  const points = 9;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (1 + 0.13 * Math.sin(seed + i * 2.4 + time * 2.2));
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#8a8f98';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#5b606a';
  ctx.stroke();
  // Soft highlight so it reads as a lump, not a flat disc.
  ctx.fillStyle = 'rgba(205, 210, 218, 0.55)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
};
