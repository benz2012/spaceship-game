import type { Screen } from '../engine/Screen';

/**
 * The steering slider shown while flying a mission route with heading
 * steering: a track along the bottom of the screen and a round knob on it.
 * The knob's place on the track is where the player wants the nose to point
 * (center = straight north, the ends = the sharpest allowed turn), and the
 * arrow inside it shows that heading. A faint dot marks where the nose
 * actually points while it turns to catch up.
 *
 * Dragging anywhere on screen slides the knob by the same distance the
 * finger moves, and the knob stays put when the finger lifts.
 */
export interface HeadingSliderState {
  /** Where the player wants the nose, radians from north (clockwise). */
  readonly want: number;
  /** Where the nose points now. */
  readonly actual: number;
  /** The sharpest allowed heading either side of north: the track's ends. */
  readonly max: number;
}

const KNOB_R = 20;
const SIDE_MARGIN = 24;
const BOTTOM_MARGIN = 14;
/** Screen height the slider takes at the bottom, so other HUD pieces can sit above it. */
export const HEADING_SLIDER_HEIGHT = KNOB_R * 2 + BOTTOM_MARGIN + 8;

export interface SliderLayout {
  readonly centerX: number;
  readonly y: number;
  /** Distance (CSS px) from the track's center to either end. */
  readonly half: number;
}

export const headingSliderLayout = (screen: Screen): SliderLayout => {
  const { width, height, safe } = screen;
  const left = safe.left + SIDE_MARGIN + KNOB_R;
  const right = width - safe.right - SIDE_MARGIN - KNOB_R;
  return {
    centerX: (left + right) / 2,
    y: height - safe.bottom - BOTTOM_MARGIN - KNOB_R,
    half: Math.max(40, (right - left) / 2),
  };
};

export const drawHeadingSlider = (
  ctx: CanvasRenderingContext2D,
  layout: SliderLayout,
  state: HeadingSliderState,
): void => {
  const { centerX, y, half } = layout;
  const xOf = (h: number): number => centerX + (h / state.max) * half;
  ctx.save();

  // Track, with ticks at center and halfway to each end.
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(centerX - half, y);
  ctx.lineTo(centerX + half, y);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (const f of [-0.5, 0, 0.5]) {
    ctx.strokeStyle = f === 0 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.22)';
    const tx = centerX + f * half;
    const h = f === 0 ? 9 : 6;
    ctx.beginPath();
    ctx.moveTo(tx, y - h);
    ctx.lineTo(tx, y + h);
    ctx.stroke();
  }

  // Where the nose points now.
  ctx.fillStyle = 'rgba(94, 255, 200, 0.55)';
  ctx.beginPath();
  ctx.arc(xOf(state.actual), y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Knob: where the nose is headed, with an arrow pointing that way.
  const kx = xOf(state.want);
  ctx.fillStyle = 'rgba(14, 22, 34, 0.85)';
  ctx.strokeStyle = 'rgba(94, 255, 200, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(kx, y, KNOB_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.translate(kx, y);
  ctx.rotate(state.want);
  ctx.fillStyle = '#5effc8';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};
