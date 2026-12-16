/**
 * Keeps the canvas backing store sized to the viewport and device pixel ratio,
 * so drawing stays crisp on high-DPI phones. Game code draws in CSS pixels.
 */
export class Screen {
  readonly ctx: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  dpr = 1;
  /** Space taken by notches / home indicators (CSS px); keep HUD clear of it. */
  safe = { top: 0, right: 0, bottom: 0, left: 0 };
  private readonly safeProbe: HTMLElement;

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas not supported');
    this.ctx = ctx;
    // Canvas can't read CSS env() directly, so measure it on a hidden element.
    this.safeProbe = document.createElement('div');
    this.safeProbe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(this.safeProbe);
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
    const cs = getComputedStyle(this.safeProbe);
    this.safe = {
      top: parseFloat(cs.paddingTop) || 0,
      right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0,
      left: parseFloat(cs.paddingLeft) || 0,
    };
  };
}
