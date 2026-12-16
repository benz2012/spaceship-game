import type { Vec2 } from './math';

/**
 * Unified input: touch / mouse / pen via Pointer Events, plus keyboard for
 * desktop play. `pointer` is the active touch point (CSS px) or null.
 */
export class Input {
  pointer: Vec2 | null = null;
  private activePointerId: number | null = null;
  private keys = new Set<string>();

  constructor(target: HTMLElement) {
    target.addEventListener('pointerdown', (e) => {
      if (this.activePointerId !== null) return;
      this.activePointerId = e.pointerId;
      target.setPointerCapture(e.pointerId);
      this.pointer = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    });
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      this.pointer = { x: e.clientX, y: e.clientY };
    });
    const release = (e: PointerEvent): void => {
      if (e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.pointer = null;
    };
    target.addEventListener('pointerup', release);
    target.addEventListener('pointercancel', release);
    target.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Keyboard direction in the range [-1, 1] on each axis. */
  keyAxis(): Vec2 {
    const k = this.keys;
    const x =
      (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const y =
      (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    return { x, y };
  }
}
