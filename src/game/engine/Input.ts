import { Joystick } from './Joystick';
import type { Vec2 } from '../core/math';

/**
 * Unified input: touch / mouse / pen drive a floating joystick via Pointer
 * Events; arrow keys / WASD work as a desktop fallback.
 */
export class Input {
  readonly joystick = new Joystick();
  private activePointerId: number | null = null;
  private keys = new Set<string>();

  constructor(target: HTMLElement) {
    target.addEventListener('pointerdown', (e) => {
      if (this.activePointerId !== null) return;
      this.activePointerId = e.pointerId;
      target.setPointerCapture(e.pointerId);
      this.joystick.press(e.clientX, e.clientY);
      e.preventDefault();
    });
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      this.joystick.move(e.clientX, e.clientY);
    });
    const release = (e: PointerEvent): void => {
      if (e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.joystick.release();
    };
    target.addEventListener('pointerup', release);
    target.addEventListener('pointercancel', release);
    target.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /**
   * Desired movement: each axis in [-1, 1], length at most 1. Comes from the
   * joystick while it's held, otherwise from the keyboard.
   */
  axis(): Vec2 {
    if (this.joystick.active) return this.joystick.vector;
    const k = this.keys;
    const x =
      (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const y =
      (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    // Keep diagonals from being faster than straight lines.
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  }
}
