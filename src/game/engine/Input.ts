import { Joystick } from './Joystick';
import { ROUTE_FLIGHT } from '../config/tuning';
import type { Vec2 } from '../core/math';

/** Steering input while flying a mission route (see RouteController). */
export interface RouteSteer {
  /** Sideways finger travel since last read, CSS px (+ = right). */
  readonly dx: number;
  /** Keyboard sideways: -1 left, 1 right, 0 none. */
  readonly keys: number;
  /** 0..1: how hard the player is braking (finger dragged down, or the down key). */
  readonly brake: number;
}

/**
 * Unified input: touch / mouse / pen drive a floating joystick via Pointer
 * Events; arrow keys / WASD work as a desktop fallback. While flying a
 * mission route (`mode = 'route'`), the same touch is read as a relative
 * drag instead: sideways travel steers, dragging down brakes.
 */
export class Input {
  readonly joystick = new Joystick();
  /** 'stick': free flight. 'route': mission flying (no joystick drawn). */
  mode: 'stick' | 'route' = 'stick';
  private activePointerId: number | null = null;
  private keys = new Set<string>();
  /** Relative drag for route mode: latest finger position, sideways travel to hand out, and the brake anchor. */
  private finger: Vec2 | null = null;
  private dragX = 0;
  private brakeAnchorY = 0;

  constructor(target: HTMLElement) {
    target.addEventListener('pointerdown', (e) => {
      if (this.activePointerId !== null) return;
      this.activePointerId = e.pointerId;
      target.setPointerCapture(e.pointerId);
      this.joystick.press(e.clientX, e.clientY);
      this.finger = { x: e.clientX, y: e.clientY };
      this.brakeAnchorY = e.clientY;
      e.preventDefault();
    });
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      this.joystick.move(e.clientX, e.clientY);
      if (this.finger) {
        this.dragX += e.clientX - this.finger.x;
        // The brake anchor follows the finger upward, so braking is always
        // "drag down from wherever you are now", however the hand creeps.
        this.brakeAnchorY = Math.min(this.brakeAnchorY, e.clientY);
        this.finger = { x: e.clientX, y: e.clientY };
      }
    });
    const release = (e: PointerEvent): void => {
      if (e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.joystick.release();
      this.finger = null;
    };
    target.addEventListener('pointerup', release);
    target.addEventListener('pointercancel', release);
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    // iOS Safari ignores the CSS that should stop its text-selection
    // magnifier (double-tap-and-hold) and double-tap zoom. Claiming the raw
    // touches stops those gestures; the pointer events above still fire.
    for (const type of ['touchstart', 'touchmove', 'touchend'] as const)
      target.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    target.addEventListener('selectstart', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Route-mode steering since the last call (sideways travel is consumed). */
  steer(): RouteSteer {
    const k = this.keys;
    const keys = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const keyBrake = k.has('ArrowDown') || k.has('KeyS') ? 1 : 0;
    const dragBrake = this.finger
      ? Math.min(1, Math.max(0, (this.finger.y - this.brakeAnchorY - ROUTE_FLIGHT.brakeDeadPx) / ROUTE_FLIGHT.brakeDragPx))
      : 0;
    const dx = this.dragX;
    this.dragX = 0;
    return { dx, keys, brake: Math.max(keyBrake, dragBrake) };
  }

  /** Draws the joystick in free flight; a small ring under the finger in route mode. */
  render(ctx: CanvasRenderingContext2D): void {
    if (this.mode === 'stick') {
      this.joystick.render(ctx);
      return;
    }
    if (!this.finger) return;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(this.finger.x, this.finger.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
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
