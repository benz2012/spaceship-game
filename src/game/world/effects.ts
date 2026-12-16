import { fromHeading, type Vec2 } from '../core/math';
import type { Camera } from '../engine/Camera';

/** Purely visual, short-lived things in the world (explosions, sparks...). */
export interface Effect {
  readonly alive: boolean;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, camera: Camera): void;
}

/**
 * Text that floats up and fades, e.g. "+1". It rises from `anchor`, which is
 * read every frame, so a popup over a moving ship travels with it.
 */
export class FloatingText implements Effect {
  /** Seconds since shown (or since last refreshed). */
  age = 0;

  constructor(
    private readonly anchor: () => Vec2,
    private text: string,
    private readonly color: string,
    private readonly duration = 0.9,
  ) {}

  get alive(): boolean {
    return this.age < this.duration;
  }

  /** Swap the text and pop it back up, e.g. to merge quick gains into one "+N". */
  refresh(text: string): void {
    this.text = text;
    this.age = Math.min(this.age, 0.1);
  }

  update(dt: number): void {
    this.age += dt;
  }

  draw(ctx: CanvasRenderingContext2D, camera: Camera): void {
    const t = this.age / this.duration;
    const at = this.anchor();
    const p = camera.toScreen({ x: at.x, y: at.y + 0.9 + t * 0.8 });
    ctx.save();
    ctx.globalAlpha = 1 - t * t;
    ctx.fillStyle = this.color;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.text, p.x, p.y);
    ctx.restore();
  }
}

/** Ring collapsing inward: something warping in. Size is in world units. */
export class WarpIn implements Effect {
  private age = 0;

  constructor(
    private readonly pos: Vec2,
    private readonly color: string,
    private readonly size = 1,
    private readonly duration = 0.45,
  ) {}

  get alive(): boolean {
    return this.age < this.duration;
  }

  update(dt: number): void {
    this.age += dt;
  }

  draw(ctx: CanvasRenderingContext2D, camera: Camera): void {
    const t = this.age / this.duration;
    const p = camera.toScreen(this.pos);
    ctx.save();
    ctx.globalAlpha = t < 0.8 ? 1 : (1 - t) / 0.2;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, this.size * camera.pxPerUnit * (1.6 - t * 1.3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Expanding ring plus a burst of sparks. Size is in world units. */
export class Explosion implements Effect {
  private age = 0;
  private readonly sparks: { dir: Vec2; speed: number }[] = [];

  constructor(
    private readonly pos: Vec2,
    private readonly color: string,
    private readonly size = 1,
    private readonly duration = 0.6,
  ) {
    for (let i = 0; i < 12; i++) {
      this.sparks.push({ dir: fromHeading(Math.random() * Math.PI * 2), speed: 0.6 + Math.random() * 0.8 });
    }
  }

  get alive(): boolean {
    return this.age < this.duration;
  }

  update(dt: number): void {
    this.age += dt;
  }

  draw(ctx: CanvasRenderingContext2D, camera: Camera): void {
    const t = this.age / this.duration;
    const p = camera.toScreen(this.pos);
    const r = this.size * camera.pxPerUnit;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (0.3 + t * 1.2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    for (const s of this.sparks) {
      const d = r * s.speed * (0.2 + t * 1.6);
      // World y is up, screen y is down.
      ctx.fillRect(p.x + s.dir.x * d - 1.5, p.y - s.dir.y * d - 1.5, 3, 3);
    }
    ctx.restore();
  }
}
