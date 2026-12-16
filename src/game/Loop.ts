/**
 * Fixed-timestep game loop. `update` always receives the same dt so physics
 * is deterministic regardless of display refresh rate; `render` runs once per
 * animation frame.
 */
export class Loop {
  private readonly step = 1 / 60;
  private accumulator = 0;
  private last = 0;
  private rafId = 0;

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: () => void,
  ) {}

  start(): void {
    this.last = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
    document.addEventListener('visibilitychange', () => {
      // Avoid a huge catch-up burst after the tab was backgrounded.
      if (!document.hidden) this.last = performance.now();
    });
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  private frame = (now: number): void => {
    // Clamp to avoid the "spiral of death" on slow frames.
    this.accumulator += Math.min((now - this.last) / 1000, 0.25);
    this.last = now;
    while (this.accumulator >= this.step) {
      this.update(this.step);
      this.accumulator -= this.step;
    }
    this.render();
    this.rafId = requestAnimationFrame(this.frame);
  };
}
