import { clamp, lerp, type Vec2 } from './math';

export class Ship {
  pos: Vec2;
  vel: Vec2 = { x: 0, y: 0 };
  /** Visual bank angle (radians) based on horizontal velocity. */
  private tilt = 0;
  private time = 0;

  readonly size = 28;
  private readonly maxSpeed = 520;
  private readonly accel = 9;

  constructor(x: number, y: number) {
    this.pos = { x, y };
  }

  /**
   * @param target point to fly toward (touch), or null
   * @param axis keyboard direction, used when there is no touch target
   */
  update(dt: number, target: Vec2 | null, axis: Vec2, bounds: { width: number; height: number }): void {
    this.time += dt;
    let desired: Vec2;
    if (target) {
      // Fly toward a point slightly above the finger so the ship stays visible.
      const dx = target.x - this.pos.x;
      const dy = target.y - this.size * 2.5 - this.pos.y;
      desired = { x: clamp(dx * 8, -this.maxSpeed, this.maxSpeed), y: clamp(dy * 8, -this.maxSpeed, this.maxSpeed) };
    } else {
      desired = { x: axis.x * this.maxSpeed, y: axis.y * this.maxSpeed };
    }

    const t = 1 - Math.exp(-this.accel * dt);
    this.vel.x = lerp(this.vel.x, desired.x, t);
    this.vel.y = lerp(this.vel.y, desired.y, t);
    this.pos.x = clamp(this.pos.x + this.vel.x * dt, this.size, bounds.width - this.size);
    this.pos.y = clamp(this.pos.y + this.vel.y * dt, this.size, bounds.height - this.size);
    this.tilt = lerp(this.tilt, clamp(this.vel.x / this.maxSpeed, -1, 1) * 0.5, t);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const s = this.size;
    ctx.save();
    ctx.translate(this.pos.x, this.pos.y);

    // Engine flame (flickers; longer when moving up).
    const thrust = 0.8 + Math.max(0, -this.vel.y / this.maxSpeed) * 0.8;
    const flicker = 0.85 + Math.sin(this.time * 40) * 0.15;
    const flame = s * 0.9 * thrust * flicker;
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
