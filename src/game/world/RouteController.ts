import { ROUTE_FLIGHT } from '../config/tuning';
import { add, clamp, damp, dot, headingOf, lerp, normalize, scale, sub, type Vec2 } from '../core/math';
import type { Input } from '../engine/Input';
import { rightOf, type Route } from './Route';
import type { Ship, ShipController } from './Ship';

/**
 * Flies a ship along a mission route. Forward is automatic: the ship climbs
 * to its top speed (boosts included) at its usual acceleration. The player
 * only steers sideways, by dragging: the finger's sideways travel moves the
 * ship's target line across the lane 1:1 with the screen, and the ship slides
 * toward it as fast as its maneuvering allows. Dragging down brakes. The
 * lane's edges hold the ship in, so it can't leave the route.
 *
 * Hitting something still costs speed: whatever the collision took off the
 * ship's forward velocity has to be built back up.
 */
export class RouteController implements ShipController {
  /** Forward speed along the route, units/s. */
  private speed = 0;
  /** Where the player wants the ship across the lane: units right of the centerline. */
  private targetSide = 0;
  /** Direction of travel, easing around the route's corners. */
  private forward: Vec2 | null = null;

  constructor(
    private readonly input: Input,
    private readonly route: Route,
    /** Current screen scale, to turn finger pixels into world units. */
    private readonly pxPerUnit: () => number,
  ) {}

  update(ship: Ship, dt: number): void {
    ship.directDrive = true;
    const at = this.route.project(ship.pos);
    const here = this.route.directionAt(at.along);
    const across = rightOf(here);
    const side = dot(sub(ship.pos, at.closest), across);
    if (!this.forward) {
      this.forward = here;
      this.targetSide = side;
      this.speed = Math.max(0, dot(ship.vel, here));
    }
    this.forward = normalize(lerp2(this.forward, here, damp(ROUTE_FLIGHT.bendRate, dt)));
    const right = rightOf(this.forward);

    // Anything that knocked the ship back (a rock) takes that speed away.
    this.speed = Math.min(this.speed, Math.max(0, dot(ship.vel, this.forward)) + 0.05);

    const stats = ship.stats;
    const steer = this.input.steer();
    const lateralMax =
      ROUTE_FLIGHT.lateralSpeed * Math.sqrt(ROUTE_FLIGHT.referenceTurnRadius / Math.max(0.1, stats.get('turnRadius')));
    const limit = Math.max(0, at.halfWidth - ship.radius);
    this.targetSide = clamp(
      this.targetSide + steer.dx / this.pxPerUnit() + steer.keys * lateralMax * dt,
      -limit,
      limit,
    );
    const lateral = clamp((this.targetSide - side) * ROUTE_FLIGHT.lateralResponse, -lateralMax, lateralMax);

    const top = stats.get('maxSpeed');
    const want = top * (1 - steer.brake * (1 - ROUTE_FLIGHT.brakeSpeedFraction));
    if (this.speed < want) {
      const time = stats.get('accelerationTime');
      this.speed = time > 0 ? Math.min(want, this.speed + (top / time) * dt) : want;
    } else {
      this.speed = lerp(this.speed, want, damp(stats.get('deceleration') * 2, dt));
    }

    ship.vel = add(scale(this.forward, this.speed), scale(right, lateral));
    ship.throttle = scale(this.forward, this.speed / Math.max(0.01, top));
    ship.desiredHeading = this.speed > 0.2 ? headingOf(ship.vel) : headingOf(this.forward);
  }

  /** Hands the ship back to normal movement. */
  release(ship: Ship): void {
    ship.directDrive = false;
  }
}

const lerp2 = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
