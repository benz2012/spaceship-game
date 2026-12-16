import { headingOf, length, sub } from '../core/math';
import type { Input } from '../engine/Input';
import type { Ship, ShipController } from './Ship';

/** Flies the ship from the joystick / keyboard; the nose follows the stick. */
export class PlayerController implements ShipController {
  constructor(private readonly input: Input) {}

  update(ship: Ship): void {
    const axis = this.input.axis();
    // Input is in screen space (y down); the world is y up.
    ship.throttle = { x: axis.x, y: -axis.y };
    ship.desiredHeading = length(ship.throttle) > 0 ? headingOf(ship.throttle) : null;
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
