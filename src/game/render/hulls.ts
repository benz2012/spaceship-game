import type { Vec2 } from '../core/math';
import type { Ship } from '../world/Ship';

/**
 * Draws a ship's body. Called with the context already translated to the
 * ship's screen position and rotated to its heading (nose = -y). `size` is
 * the pixel length of one world unit, so hulls scale with camera zoom.
 */
export interface Hull {
  draw(ctx: CanvasRenderingContext2D, ship: Ship, size: number): void;
  /**
   * Outline that shots must touch to hit, in world units in the same frame
   * as drawing (nose = -y, before the bank tilt). Without one, the hit area
   * is the ship's collision circle.
   */
  readonly hitShape?: readonly Vec2[];
}

/** Player arrowhead size: half-length in world units. */
const PLAYER_S = 0.56;

const flash = (ship: Ship, color: string): string => (ship.hitFlash > 0 ? '#ffffff' : color);

/** The player's arrowhead fighter with engine flame. */
export const playerHull: Hull = {
  // Exactly the drawn body (nose, wing tips, tail notch); the flame doesn't count.
  hitShape: [
    { x: 0, y: -PLAYER_S },
    { x: PLAYER_S * 0.75, y: PLAYER_S * 0.75 },
    { x: 0, y: PLAYER_S * 0.45 },
    { x: -PLAYER_S * 0.75, y: PLAYER_S * 0.75 },
  ],
  draw(ctx, ship, unit) {
    const s = unit * PLAYER_S;

    const flicker = 0.85 + Math.sin(ship.age * 40) * 0.15;
    const flame = s * (0.25 + ship.thrust * 0.9) * flicker;
    const grad = ctx.createLinearGradient(0, s * 0.6, 0, s * 0.6 + flame);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.4, '#ff8a3d');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, s * 0.6);
    ctx.lineTo(0, s * 0.6 + flame);
    ctx.lineTo(s * 0.28, s * 0.6);
    ctx.closePath();
    ctx.fill();

    // Scale x by cos(tilt) to fake a 3D bank.
    ctx.scale(Math.cos(ship.tilt), 1);
    ctx.fillStyle = flash(ship, '#7fd8ff');
    ctx.strokeStyle = '#e8f8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.75, s * 0.75);
    ctx.lineTo(0, s * 0.45);
    ctx.lineTo(-s * 0.75, s * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1b2a4a';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.15, s * 0.16, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};

/** 0..1 ease in-out. */
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How the sentry's free-floating base turns: a short eased nudge every few seconds. */
const SENTRY_DRIFT = {
  /** Seconds between nudges. */
  period: 4.5,
  /** Seconds each nudge takes. */
  turnTime: 1.2,
  /** Radians per nudge (one armor plate). */
  step: Math.PI / 3,
  /** Bob, in world units. */
  bob: 0.035,
};

/**
 * Outlaw Sentry: a free-floating gun platform. Its round armored base
 * drifts in place and, every few seconds, puffs its attitude jets to turn
 * one plate's width; the turret on top swivels to track you and its barrels
 * kick back each time it fires.
 */
export const sentryHull: Hull = {
  draw(ctx, ship, unit) {
    const s = unit * 0.5;
    const hit = ship.hitFlash > 0;
    const t = ship.age + ship.id * 1.7; // stagger so sentries don't move in unison

    // --- Floating base: undo the heading rotation so the turret alone tracks. ---
    ctx.save();
    ctx.rotate(-ship.heading);
    ctx.translate(Math.sin(t * 0.9) * SENTRY_DRIFT.bob * unit, Math.cos(t * 0.7) * SENTRY_DRIFT.bob * unit);

    const cycle = t / SENTRY_DRIFT.period;
    const into = (cycle % 1) * SENTRY_DRIFT.period; // seconds into this cycle
    const turning = into < SENTRY_DRIFT.turnTime;
    const ease = turning ? smooth(into / SENTRY_DRIFT.turnTime) : 1;
    const dir = ship.id % 2 ? 1 : -1;
    ctx.rotate(dir * (Math.floor(cycle) + ease) * SENTRY_DRIFT.step);

    // Faint amber halo, like a running field, so it reads as powered and adrift.
    const halo = ctx.createRadialGradient(0, 0, s * 0.5, 0, 0, s * 1.15);
    halo.addColorStop(0, 'rgba(255, 179, 71, 0.12)');
    halo.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Attitude-jet puffs while turning, from the three jet pods.
    if (turning) {
      const puff = Math.sin((into / SENTRY_DRIFT.turnTime) * Math.PI);
      ctx.fillStyle = `rgba(220, 235, 255, ${0.45 * puff})`;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const tx = -Math.sin(a) * dir;
        const ty = Math.cos(a) * dir;
        const px = Math.cos(a) * s * 0.84 + tx * s * 0.22 * (1 + puff);
        const py = Math.sin(a) * s * 0.84 + ty * s * 0.22 * (1 + puff);
        ctx.beginPath();
        ctx.arc(px, py, s * 0.1 * (0.6 + puff), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Core disc.
    ctx.fillStyle = flash(ship, '#262d38');
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Six curved armor plates with gaps between them.
    ctx.fillStyle = flash(ship, '#4a5463');
    ctx.strokeStyle = '#8f9cb0';
    ctx.lineWidth = 1.2;
    const gap = 0.16;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3 + gap / 2;
      const a1 = ((i + 1) * Math.PI) / 3 - gap / 2;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.8, a0, a1);
      ctx.arc(0, 0, s * 0.58, a1, a0, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Jet pods on the rim, with lights that blink in the gaps.
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#353d4a';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.84, Math.sin(a) * s * 0.84, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    const blink = Math.sin(t * 3) > 0.6;
    ctx.fillStyle = blink ? '#ffb347' : '#5a4a32';
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 3 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.69, Math.sin(a) * s * 0.69, s * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // The turret rides the same bob as the base.
    ctx.save();
    ctx.rotate(-ship.heading);
    ctx.translate(Math.sin(t * 0.9) * SENTRY_DRIFT.bob * unit, Math.cos(t * 0.7) * SENTRY_DRIFT.bob * unit);
    ctx.rotate(ship.heading);
    drawSentryTurret(ctx, ship, s, hit);
    ctx.restore();
  },
};

/** Twin-barrel turret, drawn in the ship's heading frame (nose = -y). */
const drawSentryTurret = (ctx: CanvasRenderingContext2D, ship: Ship, s: number, hit: boolean): void => {
  const reload = ship.weapons[0]?.reloadProgress ?? 1;
  const kick = Math.max(0, 1 - reload * 5) * s * 0.18; // recoil right after a shot

  ctx.fillStyle = flash(ship, '#4a5463');
  ctx.strokeStyle = '#a9b6c8';
  ctx.lineWidth = 1.5;
  for (const x of [-s * 0.14, s * 0.14]) {
    ctx.beginPath();
    ctx.rect(x - s * 0.06, -s * 0.95 + kick, s * 0.12, s * 0.6);
    ctx.fill();
    ctx.stroke();
  }
  // Muzzle tips glow brighter as the next shot charges.
  ctx.fillStyle = `rgba(255, 179, 71, ${0.25 + reload * 0.6})`;
  for (const x of [-s * 0.14, s * 0.14]) ctx.fillRect(x - s * 0.06, -s * 0.97 + kick, s * 0.12, s * 0.08);

  // Housing: rounded dome with a flat front.
  ctx.fillStyle = flash(ship, '#606b7c');
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.32);
  ctx.lineTo(s * 0.3, -s * 0.32);
  ctx.arc(0, 0, s * 0.42, -Math.PI / 2 + 0.8, Math.PI * 1.5 - 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sensor eye.
  const pulse = 0.65 + Math.sin(ship.age * 4) * 0.35;
  ctx.fillStyle = hit ? '#ffffff' : `rgba(255, 179, 71, ${pulse})`;
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = s * 0.4 * pulse;
  ctx.beginPath();
  ctx.arc(0, -s * 0.06, s * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
};
