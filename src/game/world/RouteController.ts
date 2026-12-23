import { ROUTE_FLIGHT } from '../config/tuning';
import { clamp, damp, headingOf, lerp } from '../core/math';
import type { Input } from '../engine/Input';
import type { Route } from './Route';
import type { Ship, ShipController } from './Ship';

/**
 * Flies a ship up a mission route, vertical-scroller style. Routes for these
 * controls always head north (up the screen), so forward is simply north and
 * automatic: the ship climbs to its top speed (boosts included) at its usual
 * acceleration. The player owns left and right entirely: the finger's
 * sideways travel moves where the ship wants to be, 1:1 with the screen, and
 * the ship slides there as fast as its maneuvering allows. Nothing steers
 * the ship for them; following the lane's bends is the skill. Dragging down
 * brakes. The lane's edges hold the ship in.
 *
 * Hitting something still costs speed: whatever the collision took off the
 * ship's northward velocity has to be built back up.
 */
export class RouteController implements ShipController {
  /** Northward speed, units/s. */
  private speed = 0;
  /** Where the player wants the ship, world x. */
  private targetX: number | null = null;

  constructor(
    private readonly input: Input,
    private readonly route: Route,
    /** Current screen scale, to turn finger pixels into world units. */
    private readonly pxPerUnit: () => number,
  ) {}

  update(ship: Ship, dt: number): void {
    ship.directDrive = true;
    if (this.targetX === null) {
      this.targetX = ship.pos.x;
      this.speed = Math.max(0, ship.vel.y);
    }
    // Anything that knocked the ship back (a rock) takes that speed away.
    this.speed = Math.min(this.speed, Math.max(0, ship.vel.y) + 0.05);

    const stats = ship.stats;
    const steer = this.input.steer();
    const lateralMax =
      ROUTE_FLIGHT.lateralSpeed * Math.sqrt(ROUTE_FLIGHT.referenceTurnRadius / Math.max(0.1, stats.get('turnRadius')));
    const lane = this.route.crossing(ship.pos.y);
    const limit = Math.max(0, lane.halfX - ship.radius);
    this.targetX = clamp(
      this.targetX + steer.dx / this.pxPerUnit() + steer.keys * lateralMax * dt,
      lane.centerX - limit,
      lane.centerX + limit,
    );
    const lateral = clamp((this.targetX - ship.pos.x) * ROUTE_FLIGHT.lateralResponse, -lateralMax, lateralMax);

    const top = stats.get('maxSpeed');
    const want = top * (1 - steer.brake * (1 - ROUTE_FLIGHT.brakeSpeedFraction));
    if (this.speed < want) {
      const time = stats.get('accelerationTime');
      this.speed = time > 0 ? Math.min(want, this.speed + (top / time) * dt) : want;
    } else {
      this.speed = lerp(this.speed, want, damp(stats.get('deceleration') * 2, dt));
    }

    ship.vel = { x: lateral, y: this.speed };
    ship.throttle = { x: 0, y: this.speed / Math.max(0.01, top) };
    // Nose up, leaning into sideways moves.
    ship.desiredHeading = this.speed > 0.2 || Math.abs(lateral) > 0.2 ? headingOf(ship.vel) : 0;
  }

  /** Hands the ship back to normal movement. */
  release(ship: Ship): void {
    ship.directDrive = false;
  }
}
