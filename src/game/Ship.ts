import { angleDiff, clamp, lerp, type Vec2 } from './math';

/**
 * The player ship. It flies through the world with velocity `vel`, but on
 * screen it stays near the center: the starfield scrolls to show movement.
 * The ship itself only drifts a little way off-center in the direction it's
 * moving (on a springy tether), then settles back as it slows down.
 */
export class Ship {
  /** World velocity (px/s). The starfield scrolls opposite to this. */
  vel: Vec2 = { x: 0, y: 0 };
  /** Screen position, recomputed each update as screen center + offset. */
  pos: Vec2;

  readonly size = 28;
  private readonly maxSpeed = 520;
  /** How quickly velocity reaches the stick's target while it's held... */
  private readonly accel = 4;
  /** ...and how quickly the ship coasts to a stop after release (lower = longer glide). */
  private readonly decel = 2;
  /** How quickly the nose turns toward the stick direction. */
  private readonly turnRate = 10;

  /** Spring tether pulling the ship toward its target offset from center. */
  private offset: Vec2 = { x: 0, y: 0 };
  private offsetVel: Vec2 = { x: 0, y: 0 };
  private readonly springStiffness = 60;
  /** Below 1 the spring overshoots a little when snapping back — the "juice". */
  private readonly springDamping = 0.55;
  /** At full speed the ship sits this fraction of the short screen side off-center. */
  private readonly maxOffsetFraction = 0.18;

  /** Facing angle in radians; 0 = nose up, clockwise positive. */
  private heading = 0;
  /** Visual bank (radians) while turning. */
  private tilt = 0;
  /** Smoothed engine power 0..1, drives flame length. */
  private thrust = 0;
  private time = 0;

  constructor(x: number, y: number) {
    this.pos = { x, y };
  }

  /**
   * @param axis desired direction and strength, each axis in [-1, 1]
   *             (from the joystick or keyboard)
   */
  update(dt: number, axis: Vec2, bounds: { width: number; height: number }): void {
    this.time += dt;
    const amp = Math.hypot(axis.x, axis.y);

    // Velocity eases toward the stick; when released it coasts down to zero.
    const t = 1 - Math.exp(-(amp > 0 ? this.accel : this.decel) * dt);
    this.vel.x = lerp(this.vel.x, axis.x * this.maxSpeed, t);
    this.vel.y = lerp(this.vel.y, axis.y * this.maxSpeed, t);
    // Exponential easing never quite reaches zero; settle fully so stars stop dead.
    if (amp === 0 && Math.hypot(this.vel.x, this.vel.y) < 3) this.vel = { x: 0, y: 0 };
    this.thrust = lerp(this.thrust, amp, 1 - Math.exp(-12 * dt));

    // Turn the nose toward where the stick points; bank in proportion to turn speed.
    let turned = 0;
    if (amp > 0) {
      const target = Math.atan2(axis.x, -axis.y);
      turned = angleDiff(this.heading, target) * (1 - Math.exp(-this.turnRate * dt));
      this.heading += turned;
    }
    this.tilt = lerp(this.tilt, clamp((turned / dt) * 0.12, -0.7, 0.7), 1 - Math.exp(-10 * dt));

    // Spring the screen offset toward a point ahead of the ship's motion.
    const maxOffset = Math.min(bounds.width, bounds.height) * this.maxOffsetFraction;
    const k = this.springStiffness;
    const c = 2 * Math.sqrt(k) * this.springDamping;
    for (const a of ['x', 'y'] as const) {
      const target = (this.vel[a] / this.maxSpeed) * maxOffset;
      this.offsetVel[a] += (k * (target - this.offset[a]) - c * this.offsetVel[a]) * dt;
      this.offset[a] += this.offsetVel[a] * dt;
    }
    this.pos.x = bounds.width / 2 + this.offset.x;
    this.pos.y = bounds.height / 2 + this.offset.y;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const s = this.size;
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);
    ctx.rotate(this.heading);

    // Engine flame: a small idle glow, growing with thrust.
    const flicker = 0.85 + Math.sin(this.time * 40) * 0.15;
    const flame = s * (0.25 + this.thrust * 0.9) * flicker;
    const grad = ctx.createLinearGradient(0, s * 0.6, 0, s * 0.6 + flame);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.4, '#ff8a3d');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, s * 0.6);
    ctx.lineTo(0, s * 0.6 + flame);
    ctx.lineTo(s * 0.28, s * 0.6);
    ctx.closePath();
    ctx.fill();

    // Hull — scale x by cos(tilt) to fake a 3D bank.
    ctx.scale(Math.cos(this.tilt), 1);
    ctx.fillStyle = '#7fd8ff';
    ctx.strokeStyle = '#e8f8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.75, s * 0.75);
    ctx.lineTo(0, s * 0.45);
    ctx.lineTo(-s * 0.75, s * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit
    ctx.fillStyle = '#1b2a4a';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.15, s * 0.16, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
