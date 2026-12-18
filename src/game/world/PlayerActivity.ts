import type { Ship } from './Ship';

/** Below this speed (units/s) the ship counts as sitting still. */
const STILL_SPEED = 0.1;

/**
 * Time-based facts about how the player is playing, for systems that want
 * to react to behaviour (e.g. tidbits not spawning for someone idling).
 * Updated once per game step; add more measures here as they're needed.
 */
export class PlayerActivity {
  /** Seconds since the ship last moved (0 while moving). */
  secondsStill = 0;
  /** Seconds since the player last took damage. */
  secondsSinceDamaged = Infinity;
  /** Seconds of play this session. */
  sessionSeconds = 0;
  /** Units flown this session. */
  distanceTravelled = 0;

  constructor(private readonly ship: Ship) {}

  update(dt: number): void {
    this.sessionSeconds += dt;
    this.secondsSinceDamaged += dt;
    const speed = Math.hypot(this.ship.vel.x, this.ship.vel.y);
    this.distanceTravelled += speed * dt;
    this.secondsStill = speed < STILL_SPEED ? this.secondsStill + dt : 0;
  }

  /** Call when the player takes damage. */
  damaged(): void {
    this.secondsSinceDamaged = 0;
  }
}
