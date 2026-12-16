import { CAMERA } from '../config/tuning';
import { vec, type Vec2 } from '../core/math';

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

  constructor(
    private readonly unitPx: number,
    private readonly view: { readonly width: number; readonly height: number },
  ) {}

  get pxPerUnit(): number {
    return this.unitPx * this.zoom;
  }

  toScreen(p: Vec2): Vec2 {
    const ppu = this.pxPerUnit;
    return {
      x: this.view.width / 2 + (p.x - this.pos.x) * ppu,
      y: this.view.height / 2 - (p.y - this.pos.y) * ppu,
    };
  }

  /**
   * @param target world position to keep near the center
   * @param motion target velocity as a fraction of its max speed (length 0..1)
   */
  follow(target: Vec2, motion: Vec2, dt: number): void {
    const maxLead = (Math.min(this.view.width, this.view.height) * CAMERA.maxLeadFraction) / this.pxPerUnit;
    const k = CAMERA.stiffness;
    const c = 2 * Math.sqrt(k) * CAMERA.damping;
    for (const a of ['x', 'y'] as const) {
      this.leadVel[a] += (k * (motion[a] * maxLead - this.lead[a]) - c * this.leadVel[a]) * dt;
      this.lead[a] += this.leadVel[a] * dt;
    }
    this.pos = { x: target.x - this.lead.x, y: target.y - this.lead.y };
  }

  /** Jump straight to a target with no lead (e.g. on respawn). */
  snapTo(target: Vec2): void {
    this.lead = vec();
    this.leadVel = vec();
    this.pos = { ...target };
  }
}
