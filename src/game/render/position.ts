/**
 * World positions read as "x ⌖ y": a position-indicator icon (a ring with a
 * crosshair running through it) separates the two numbers. The icon is one
 * SVG path, drawn on the canvas HUD with Path2D and inlined as SVG in the
 * DOM sheets, so both look the same regardless of fonts.
 */
const VIEWBOX = 16;
const ICON_PATH = 'M8 1V15M1 8H15M12.5 8A4.5 4.5 0 1 1 3.5 8A4.5 4.5 0 1 1 12.5 8Z';
const STROKE = 1.4;

let path2d: Path2D | null = null;

/** Draws the icon centered at (cx, cy), `size` px across, in `color`. */
export const drawPositionIcon = (ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string): void => {
  path2d ??= new Path2D(ICON_PATH);
  const k = size / VIEWBOX;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(k, k);
  ctx.strokeStyle = color;
  ctx.lineWidth = STROKE;
  ctx.stroke(path2d);
  ctx.restore();
};

/** The same icon for DOM UI; sized by CSS and drawn in the text colour. */
export const POSITION_ICON_SVG = `<svg class="position-icon" viewBox="0 0 ${VIEWBOX} ${VIEWBOX}" aria-hidden="true"><path d="${ICON_PATH}" fill="none" stroke="currentColor" stroke-width="${STROKE}"/></svg>`;

/** Rounds for display; `|| 0` turns -0 into 0. */
export const roundCoord = (n: number): string => String(Math.round(n) || 0);
