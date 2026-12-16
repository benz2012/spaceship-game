/**
 * Keeps the canvas backing store sized to the viewport and device pixel ratio,
 * so drawing stays crisp on high-DPI phones. Game code draws in CSS pixels.
 */
export class Screen {
  readonly ctx: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas not supported');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('resize', this.resize);
  }

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    // Cap DPR: 3x canvases cost a lot of fill-rate for little visual gain.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };
}
