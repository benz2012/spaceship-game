import { headingOf, length, sub } from '../core/math';
import type { Input } from '../engine/Input';
import type { Ship, ShipController } from './Ship';

/**
 * Flies the ship from the joystick / keyboard. The nose points where the ship
 * is actually going (which lags the stick by the turn radius), or at the
 * stick while nearly stopped. With the stick released the nose holds still.
 */
export class PlayerController implements ShipController {
  constructor(private readonly input: Input) {}

  update(ship: Ship): void {
    const axis = this.input.axis();
    // Input is in screen space (y down); the world is y up.
    ship.throttle = { x: axis.x, y: -axis.y };
    // Only while steering: a bump or a coast after letting go shouldn't spin the nose.
    if (length(ship.throttle) === 0) ship.desiredHeading = null;
    else ship.desiredHeading = length(ship.vel) > 0.3 ? headingOf(ship.vel) : headingOf(ship.throttle);
  }
}

/** Doesn't move; turns to face whatever its first weapon is locked on to. */
export class TurretController implements ShipController {
  update(ship: Ship): void {
    ship.throttle = { x: 0, y: 0 };
    const target = ship.weapons[0]?.target;
    ship.desiredHeading = target ? headingOf(sub(target.pos, ship.pos)) : null;
  }
}
