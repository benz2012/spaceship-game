/**
 * The "world position" icon: a tiny minimap grid (ring, crosshair, inner
 * ring) without blips. Used as the separator in "x ⌖ y" position readouts so
 * they read as coordinates on the map.
 */
export const drawPositionIcon = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha *= 0.6;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.moveTo(cx + r / 2, cy);
  ctx.arc(cx, cy, r / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
};

/** The same icon as inline SVG for DOM UI; inherits the text colour. */
export const POSITION_ICON_SVG =
  '<svg class="position-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.2"/><g fill="none" stroke="currentColor" stroke-width="1" opacity=".6"><path d="M1 8h14M8 1v14"/><circle cx="8" cy="8" r="3.5"/></g></svg>';
