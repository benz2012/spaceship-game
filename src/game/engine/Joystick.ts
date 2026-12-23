import { JOYSTICK_RADIUS } from '../config/tuning';
import type { Vec2 } from '../core/math';

/**
 * Floating virtual joystick: wherever a touch starts becomes the stick's
 * center. Dragging away from it gives a direction and an amplitude (0..1)
 * that grows until the thumb reaches `radius`, then stays at full strength.
 * Dragging further pulls the base along behind the thumb, so a hand that
 * creeps never ends up pinned against the edge.
 */
export class Joystick {
  /** Distance (CSS px) from center at which the stick is fully deflected. */
  readonly radius = JOYSTICK_RADIUS;
  /** Inner fraction of the radius that reads as zero, so a resting thumb doesn't drift. */
  private readonly deadZone = 0.12;

  private origin: Vec2 | null = null;
  private thumb: Vec2 = { x: 0, y: 0 };

  get active(): boolean {
    return this.origin !== null;
  }

  press(x: number, y: number): void {
    this.origin = { x, y };
    this.thumb = { x, y };
  }

  move(x: number, y: number): void {
    if (!this.origin) return;
    this.thumb = { x, y };
    const dx = x - this.origin.x;
    const dy = y - this.origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.radius) {
      const k = (dist - this.radius) / dist;
      this.origin = { x: this.origin.x + dx * k, y: this.origin.y + dy * k };
    }
  }

  release(): void {
    this.origin = null;
  }

  /** Stick deflection: each axis in [-1, 1], length at most 1. Zero when idle. */
  get vector(): Vec2 {
    if (!this.origin) return { x: 0, y: 0 };
    const dx = this.thumb.x - this.origin.x;
    const dy = this.thumb.y - this.origin.y;
    const dist = Math.hypot(dx, dy);
    const raw = Math.min(dist / this.radius, 1);
    if (raw <= this.deadZone) return { x: 0, y: 0 };
    // Rescale so amplitude ramps smoothly from 0 at the dead zone edge to 1.
    const amp = (raw - this.deadZone) / (1 - this.deadZone);
    return { x: (dx / dist) * amp, y: (dy / dist) * amp };
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (!this.origin) return;
    const { x: ox, y: oy } = this.origin;

    // Base: shows the center and how far the stick can travel.
    ctx.beginPath();
    ctx.arc(ox, oy, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.stroke();

    // Knob: follows the thumb but never leaves the base.
    const dx = this.thumb.x - ox;
    const dy = this.thumb.y - oy;
    const dist = Math.hypot(dx, dy);
    const k = dist > this.radius ? this.radius / dist : 1;
    ctx.beginPath();
    ctx.arc(ox + dx * k, oy + dy * k, this.radius * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
  }
}
