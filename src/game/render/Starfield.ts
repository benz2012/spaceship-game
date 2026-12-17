import { CAMERA } from '../config/tuning';
import { mod } from '../core/math';
import type { Rng } from '../core/rng';
import type { Camera } from '../engine/Camera';

interface Star {
  /** Position within one repeating tile, in px. */
  x: number;
  y: number;
  /** 0..1 — nearer stars are bigger, brighter and move more (parallax). */
  depth: number;
}

/**
 * Background stars that shift opposite to the camera, so they're the main
 * cue for movement. Stars live in a square tile that repeats across the
 * screen, so it covers any screen size and never runs out.
 */
export class Starfield {
  private readonly stars: Star[] = [];

  constructor(
    rng: Rng,
    private readonly tile = 800,
    count = 300,
  ) {
    for (let i = 0; i < count; i++) {
      this.stars.push({ x: rng() * tile, y: rng() * tile, depth: rng() });
    }
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera, width: number, height: number): void {
    const T = this.tile;
    const shiftX = camera.pos.x * camera.pxPerUnit;
    const shiftY = -camera.pos.y * camera.pxPerUnit; // world y up → screen y down
    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {
      const f = CAMERA.starParallax * (0.1 + s.depth * 0.9);
      const size = 0.5 + s.depth * 1.8;
      // Kept a little dim so stars don't compete with world labels.
      ctx.globalAlpha = 0.22 + s.depth * 0.5;
      const x0 = mod(s.x - shiftX * f, T);
      const y0 = mod(s.y - shiftY * f, T);
      for (let x = x0; x < width; x += T) {
        for (let y = y0; y < height; y += T) ctx.fillRect(x, y, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }
}
