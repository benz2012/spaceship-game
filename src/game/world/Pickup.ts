import type { Vec2 } from '../core/math';
import type { Currency } from './Wallet';

/**
 * Something floating in space that a ship can collect, e.g. a blob of Matter.
 * Movement (drifting, magnet pull) and collection are handled by the World.
 */
export class Pickup {
  alive = true;
  /** Seconds since spawned. */
  age = 0;
  /** Per-pickup randomness for the wobbly shape. */
  readonly seed = Math.random() * 1000;

  constructor(
    readonly currency: Currency,
    readonly amount: number,
    /** World units. */
    readonly radius: number,
    public pos: Vec2,
    public vel: Vec2,
  ) {}
}
