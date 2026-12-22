import { CAMERA } from '../config/tuning';
import { clamp, damp, distance, lerp, vec, type Vec2 } from '../core/math';

/**
 * Maps world units (y up) to screen pixels (y down). `zoom` scales how many
 * pixels one unit takes, so nothing else needs to know the screen size.
 *
 * The camera follows a target with a springy "lead": while the target moves
 * it drifts off-center in its direction of travel, and settles back to the
 * center when it stops.
 */
export class Camera {
  /** World position shown at the center of the screen. */
  pos: Vec2 = vec();
  zoom = 1;
  /** Target's offset from the camera, in world units. */
  private lead: Vec2 = vec();
  private leadVel: Vec2 = vec();
  /**
   * Framing goals on top of following (e.g. a mission zooms out and looks
   * ahead along its route); the camera eases toward them.
   */
  private framing: { zoom: number; ahead: Vec2 | null; aheadFraction: number } = { zoom: 1, ahead: null, aheadFraction: 0 };
  /** Current look-ahead offset in world units, easing toward the framing goal. */
  private offset: Vec2 = vec();
  /** Active scripted move, if any; overrides following until it finishes. */
  private pan: { from: Vec2; to: Vec2; delay: number; duration: number; t: number } | null = null;

  constructor(
    private readonly unitPx: number,
    private readonly view: { readonly width: number; readonly height: number },
  ) {}

  get pxPerUnit(): number {
    return this.unitPx * this.zoom;
  }

  /**
   * What's on screen right now, in world units: center and half-extents.
   * `parallax` < 1 gives the view of a farther-back layer (see toScreen).
   */
  viewRect(parallax = 1): { center: Vec2; halfWidth: number; halfHeight: number } {
    const ppu = this.pxPerUnit;
    return { center: { x: this.pos.x * parallax, y: this.pos.y * parallax }, halfWidth: this.view.width / 2 / ppu, halfHeight: this.view.height / 2 / ppu };
  }

  /**
   * @param parallax layer depth: 1 = the world's own layer; less = farther
   *   back, where the camera appears to move only that fraction as far.
   */
  toScreen(p: Vec2, parallax = 1): Vec2 {
    const ppu = this.pxPerUnit;
    return {
      x: this.view.width / 2 + (p.x - this.pos.x * parallax) * ppu,
      y: this.view.height / 2 - (p.y - this.pos.y * parallax) * ppu,
    };
  }

  /**
   * Sets how the camera frames the target from now on: `zoom` (1 = normal),
   * and optionally a direction to look ahead in, placing the target
   * `aheadFraction` of the view's height back from the center that way.
   * While looking ahead, the usual movement lead is switched off.
   */
  frame(zoom: number, ahead: Vec2 | null = null, aheadFraction = 0): void {
    this.framing = { zoom, ahead, aheadFraction };
  }

  /**
   * @param target world position to keep near the center
   * @param motion target velocity as a fraction of its max speed (length 0..1)
   */
  follow(target: Vec2, motion: Vec2, dt: number): void {
    if (this.pan) {
      this.stepPan(dt);
      return;
    }
    const f = this.framing;
    this.zoom = lerp(this.zoom, f.zoom, damp(CAMERA.framingRate, dt));
    // Look-ahead distance from the goal zoom, so it doesn't creep while zooming.
    const aheadUnits = f.ahead ? (this.view.height / (this.unitPx * f.zoom)) * f.aheadFraction : 0;
    const want = f.ahead ? { x: f.ahead.x * aheadUnits, y: f.ahead.y * aheadUnits } : vec();
    const ease = damp(CAMERA.framingRate, dt);
    this.offset = { x: lerp(this.offset.x, want.x, ease), y: lerp(this.offset.y, want.y, ease) };
    if (f.ahead) motion = vec(); // the look-ahead replaces the movement lead
    target = { x: target.x + this.offset.x, y: target.y + this.offset.y };

    const maxLead = (Math.min(this.view.width, this.view.height) * CAMERA.maxLeadFraction) / this.pxPerUnit;
    const k = CAMERA.stiffness;
    const c = 2 * Math.sqrt(k) * CAMERA.damping;
    for (const a of ['x', 'y'] as const) {
      this.leadVel[a] += (k * (motion[a] * maxLead - this.lead[a]) - c * this.leadVel[a]) * dt;
      this.lead[a] += this.leadVel[a] * dt;
    }
    this.pos = { x: target.x - this.lead.x, y: target.y - this.lead.y };
  }

  /**
   * Glide to `to` after holding still for `delay` seconds, easing in and
   * out over `duration`. Following resumes, centered, when it arrives.
   */
  panTo(to: Vec2, delay: number, duration: number): void {
    this.pan = { from: { ...this.pos }, to: { ...to }, delay, duration, t: 0 };
  }

  /** Pan duration that grows with distance, within the configured bounds. */
  panDurationTo(to: Vec2): number {
    return clamp(
      distance(this.pos, to) * CAMERA.respawnPanSecondsPerUnit,
      CAMERA.respawnPanMin,
      CAMERA.respawnPanMax,
    );
  }

  private stepPan(dt: number): void {
    const pan = this.pan!;
    if (pan.delay > 0) {
      pan.delay -= dt;
      return;
    }
    pan.t = Math.min(1, pan.t + dt / pan.duration);
    const e = easeInOutCubic(pan.t);
    this.pos = { x: lerp(pan.from.x, pan.to.x, e), y: lerp(pan.from.y, pan.to.y, e) };
    if (pan.t >= 1) this.snapTo(pan.to);
  }

  /** Jump straight to a target with no lead. */
  snapTo(target: Vec2): void {
    this.lead = vec();
    this.leadVel = vec();
    this.pos = { ...target };
    this.pan = null;
  }
}

const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
