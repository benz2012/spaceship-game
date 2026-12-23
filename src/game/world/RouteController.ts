import { ROUTE_FLIGHT } from '../config/tuning';
import { angleDiff, clamp, damp, headingOf, lerp } from '../core/math';
import type { Input, RouteSteer } from '../engine/Input';
import type { Route } from './Route';
import type { Ship, ShipController } from './Ship';

/**
 * Flies a ship up a mission route, vertical-scroller style. This describes
 * 'position' steering; see ROUTE_FLIGHT.steering and flyHeading for 'heading'. Routes for these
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
  /** Heading steering: where the nose points, and where the finger wants it (radians from north, clockwise). */
  private heading: number | null = null;
  private wantHeading = 0;
  /** Heading steering: swinging round to face the route at the start; no steering or thrust meanwhile. */
  private aligning = false;
  /** The velocity this controller set last step, to tell when a collision changed it. */
  private lastVel: { x: number; y: number } | null = null;

  constructor(
    private readonly input: Input,
    private readonly route: Route,
    /** Current screen scale, to turn finger pixels into world units ('position' steering). */
    private readonly pxPerUnit: () => number,
    /** Finger travel (CSS px) per radian of heading: the steering slider's scale ('heading' steering). */
    private readonly pxPerRadian: () => number,
  ) {}

  /** For the steering slider: wanted and actual heading. Null unless flying with heading steering. */
  get steering(): { want: number; actual: number; max: number } | null {
    if (ROUTE_FLIGHT.steering !== 'heading' || this.heading === null) return null;
    const max = ROUTE_FLIGHT.maxHeading;
    return { want: this.wantHeading, actual: clamp(this.heading, -max, max), max };
  }

  update(ship: Ship, dt: number): void {
    ship.directDrive = true;
    if (this.targetX === null) {
      this.targetX = ship.pos.x;
      this.speed = Math.max(0, ship.vel.y);
    }
    // Anything that knocked the ship back (a rock) takes that speed away:
    // compare its velocity now with what this controller set last step.
    if (this.lastVel) {
      const len = Math.hypot(this.lastVel.x, this.lastVel.y);
      if (len > 0.01) {
        const along = (ship.vel.x * this.lastVel.x + ship.vel.y * this.lastVel.y) / len;
        this.speed = Math.max(0, this.speed - Math.max(0, len - along - 0.05));
      }
    }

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
    const top = stats.get('maxSpeed');
    const want = top * (1 - steer.brake * (1 - ROUTE_FLIGHT.brakeSpeedFraction));
    if (this.speed < want) {
      const time = stats.get('accelerationTime');
      this.speed = time > 0 ? Math.min(want, this.speed + (top / time) * dt) : want;
    } else {
      this.speed = lerp(this.speed, want, damp(stats.get('deceleration') * 2, dt));
    }

    if (ROUTE_FLIGHT.steering === 'heading') {
      this.flyHeading(ship, dt, steer, lane, limit);
      return;
    }

    const lateral = clamp((this.targetX - ship.pos.x) * ROUTE_FLIGHT.lateralResponse, -lateralMax, lateralMax);

    ship.vel = { x: lateral, y: this.speed };
    this.lastVel = ship.vel;
    ship.throttle = { x: 0, y: this.speed / Math.max(0.01, top) };
    // Nose up, leaning into sideways moves.
    ship.desiredHeading = this.speed > 0.2 || Math.abs(lateral) > 0.2 ? headingOf(ship.vel) : 0;
  }

  /**
   * Heading steering: the finger turns where the nose wants to point, the
   * nose turns there at the ship's turn rate (maxSpeed / turnRadius), and
   * the ship flies along it at the route speed. Letting go keeps the
   * heading. The lane's edges stop sideways travel but don't straighten
   * the ship out.
   */
  private flyHeading(
    ship: Ship,
    dt: number,
    steer: RouteSteer,
    lane: { centerX: number },
    limit: number,
  ): void {
    const stats = ship.stats;
    const max = ROUTE_FLIGHT.maxHeading;
    if (this.heading === null) {
      // Starting out: swing round from wherever the ship faces to the
      // route's first stretch, once, before anything else.
      this.heading = angleDiff(0, ship.heading);
      this.wantHeading = clamp(headingOf(this.route.directionAt(0)), -max, max);
      this.aligning = true;
    }
    if (this.aligning) {
      const left = angleDiff(this.heading, this.wantHeading);
      const swing = ROUTE_FLIGHT.alignRate * dt;
      this.heading = Math.abs(left) <= swing ? this.wantHeading : this.heading + Math.sign(left) * swing;
      if (this.heading === this.wantHeading) this.aligning = false;
      this.speed = 0;
      ship.vel = { x: 0, y: 0 };
      this.lastVel = null;
      ship.throttle = { x: 0, y: 0 };
      ship.desiredHeading = this.heading;
      ship.heading = this.heading;
      return;
    }
    const turnRate = stats.get('maxSpeed') / Math.max(0.1, stats.get('turnRadius'));
    this.wantHeading = clamp(
      this.wantHeading + steer.dx / this.pxPerRadian() + steer.keys * turnRate * dt,
      -max,
      max,
    );
    const turn = clamp(this.wantHeading - this.heading, -turnRate * dt, turnRate * dt);
    this.heading = clamp(this.heading + turn, -max, max);

    let vx = Math.sin(this.heading) * this.speed;
    const vy = Math.cos(this.heading) * this.speed;
    // Against an edge and still pointing into it: slide along it.
    const offset = ship.pos.x - lane.centerX;
    if ((offset >= limit && vx > 0) || (offset <= -limit && vx < 0)) vx = 0;
    if (Math.abs(offset) > limit) ship.pos = { x: lane.centerX + Math.sign(offset) * limit, y: ship.pos.y };

    ship.vel = { x: vx, y: vy };
    this.lastVel = ship.vel;
    ship.throttle = { x: 0, y: this.speed / Math.max(0.01, stats.get('maxSpeed')) };
    ship.desiredHeading = this.heading;
  }

  /** Hands the ship back to normal movement. */
  release(ship: Ship): void {
    ship.directDrive = false;
  }
}
