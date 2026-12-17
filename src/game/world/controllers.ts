import { headingOf, length, sub } from '../core/math';
import type { Input } from '../engine/Input';
import type { Ship, ShipController } from './Ship';

/**
 * Flies the ship from the joystick / keyboard. The nose points where the ship
 * is actually going (which lags the stick by the turn radius), or at the
 * stick while nearly stopped.
 */
export class PlayerController implements ShipController {
  constructor(private readonly input: Input) {}

  update(ship: Ship): void {
    const axis = this.input.axis();
    // Input is in screen space (y down); the world is y up.
    ship.throttle = { x: axis.x, y: -axis.y };
    if (length(ship.vel) > 0.3) ship.desiredHeading = headingOf(ship.vel);
    else ship.desiredHeading = length(ship.throttle) > 0 ? headingOf(ship.throttle) : null;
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
