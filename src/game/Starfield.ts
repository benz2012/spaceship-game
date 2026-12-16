import { rand } from './math';

interface Star {
  x: number;
  y: number;
  /** 0..1 — nearer stars are bigger, brighter and faster (parallax). */
  depth: number;
}

export class Starfield {
  private stars: Star[] = [];

  constructor(count: number, width: number, height: number) {
    for (let i = 0; i < count; i++) {
      this.stars.push({ x: rand(0, width), y: rand(0, height), depth: Math.random() });
    }
  }

  update(dt: number, speed: number, width: number, height: number): void {
    for (const s of this.stars) {
      s.y += speed * (0.2 + s.depth) * dt;
      if (s.y > height) {
        s.y -= height;
        s.x = rand(0, width);
      }
      if (s.x > width) s.x = rand(0, width);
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
