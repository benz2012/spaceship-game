import { rand, type Vec2 } from './math';

interface Star {
  x: number;
  y: number;
  /** 0..1 — nearer stars are bigger, brighter and faster (parallax). */
  depth: number;
}

/**
 * Background stars that scroll opposite to the ship's world velocity, so they
 * are the player's main cue for movement. Nearer stars move faster.
 */
export class Starfield {
  private stars: Star[] = [];
  /** Screen speed of the nearest stars, as a fraction of ship speed. */
  private readonly parallax = 0.8;

  constructor(count: number, width: number, height: number) {
    for (let i = 0; i < count; i++) {
      this.stars.push({ x: rand(0, width), y: rand(0, height), depth: Math.random() });
    }
  }

  update(dt: number, shipVel: Vec2, width: number, height: number): void {
    for (const s of this.stars) {
      const f = this.parallax * (0.1 + s.depth * 0.9);
      // Wrap around all four edges so the field is endless in every direction.
      s.x = mod(s.x - shipVel.x * f * dt, width);
      s.y = mod(s.y - shipVel.y * f * dt, height);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const s of this.stars) {
      const size = 0.5 + s.depth * 1.8;
      ctx.globalAlpha = 0.3 + s.depth * 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x, s.y, size, size);
    }
    ctx.globalAlpha = 1;
  }
}

const mod = (v: number, m: number): number => ((v % m) + m) % m;
