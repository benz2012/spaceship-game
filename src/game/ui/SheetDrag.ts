/**
 * Swipe-to-close for a sheet: down for a bottom sheet, up for a top sheet.
 * Dragging toward the edge while there's nothing left to scroll that way
 * moves the sheet with the finger and fades the backdrop; on release it
 * closes if pulled far enough or flicked, otherwise springs back.
 *
 * Uses touch events (not pointer events) for touch, because the sheet also
 * scrolls natively and only touch events let us take over the gesture with
 * preventDefault. Mouse drags go through pointer events for desktop.
 */
export class SheetDrag {
  private startY = 0;
  private dy = 0;
  /** Recent finger positions, for release velocity. */
  private samples: { y: number; t: number }[] = [];
  private tracking = false;
  private dragging = false;
  private suppressClick = false;

  constructor(
    private readonly sheet: HTMLElement,
    private readonly backdrop: HTMLElement,
    private readonly onClose: () => void,
    /** Which way the sheet leaves: 'down' for bottom sheets, 'up' for top sheets. */
    private readonly direction: 'down' | 'up' = 'down',
  ) {
    sheet.addEventListener('touchstart', (e) => this.start(e.touches[0].clientY), { passive: true });
    sheet.addEventListener(
      'touchmove',
      (e) => {
        if (this.move(e.touches[0].clientY)) e.preventDefault();
      },
      { passive: false },
    );
    sheet.addEventListener('touchend', () => this.end());
    sheet.addEventListener('touchcancel', () => this.end());

    sheet.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') this.start(e.clientY);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.move(e.clientY);
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') this.end();
    });
    // A mouse drag ends with a click on whatever is under it; swallow that.
    sheet.addEventListener(
      'click',
      (e) => {
        if (!this.suppressClick) return;
        this.suppressClick = false;
        e.stopPropagation();
        e.preventDefault();
      },
      { capture: true },
    );
  }

  private get sign(): 1 | -1 {
    return this.direction === 'down' ? 1 : -1;
  }

  private atScrollEdge(): boolean {
    const el = this.sheet;
    return this.direction === 'down' ? el.scrollTop <= 0 : el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
  }

  private start(y: number): void {
    if (!this.sheet.classList.contains('open')) return;
    this.startY = y;
    this.samples = [{ y, t: performance.now() }];
    this.dy = 0;
    this.tracking = true;
    this.dragging = false;
  }

  /** Returns true while the gesture is ours (so native scrolling is blocked). */
  private move(y: number): boolean {
    if (!this.tracking) return false;
    // Measured toward the closing edge, so positive always means "closing".
    this.dy = (y - this.startY) * this.sign;
    const now = performance.now();
    this.samples.push({ y, t: now });
    while (this.samples.length > 2 && now - this.samples[0].t > 100) this.samples.shift();
    if (!this.dragging) {
      // Only take over when there's nothing left to scroll in that direction.
      if (this.dy > 6 && this.atScrollEdge()) {
        this.dragging = true;
        this.sheet.classList.add('dragging');
      } else if (Math.abs(this.dy) > 6) {
        this.tracking = false; // a normal scroll; leave it alone
        return false;
      } else {
        return false;
      }
    }
    const offset = Math.max(0, this.dy);
    this.sheet.style.transform = `translateY(${offset * this.sign}px)`;
    this.backdrop.style.opacity = String(Math.max(0, 1 - offset / this.sheet.offsetHeight));
    return true;
  }

  private end(): void {
    if (!this.tracking) return;
    this.tracking = false;
    if (!this.dragging) return;
    this.dragging = false;
    this.suppressClick = true;
    setTimeout(() => (this.suppressClick = false), 0);

    // Velocity over the last ~100ms, so a slow drag that ends in a flick counts.
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const velocity = ((last.y - first.y) * this.sign) / Math.max(1, last.t - first.t); // px/ms, + is closing
    const shouldClose = this.dy > Math.min(140, this.sheet.offsetHeight * 0.3) || velocity > 0.5;
    // Re-enable the CSS transition and clear the inline position in the same
    // frame: the sheet animates from where the finger left it.
    this.sheet.classList.remove('dragging');
    this.sheet.style.transform = '';
    this.backdrop.style.opacity = '';
    if (shouldClose) this.onClose();
  }
}
