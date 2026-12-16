import type { Ship } from '../world/Ship';

/**
 * Draws a ship's body. Called with the context already translated to the
 * ship's screen position and rotated to its heading (nose = -y). `size` is
 * the pixel length of one world unit, so hulls scale with camera zoom.
 */
export interface Hull {
  draw(ctx: CanvasRenderingContext2D, ship: Ship, size: number): void;
}

const flash = (ship: Ship, color: string): string => (ship.hitFlash > 0 ? '#ffffff' : color);

/** The player's arrowhead fighter with engine flame. */
export const playerHull: Hull = {
  draw(ctx, ship, unit) {
    const s = unit * 0.56;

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

/** Basic enemy: a squat claw-shaped gunship with a glowing core. */
export const raiderHull: Hull = {
  draw(ctx, ship, unit) {
    const s = unit * 0.5;
    ctx.fillStyle = flash(ship, '#c8324a');
    ctx.strokeStyle = '#ffb3bf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.lineTo(s * 0.35, -s * 0.9);
    ctx.lineTo(s * 0.9, -s * 0.1);
    ctx.lineTo(s * 0.5, s * 0.75);
    ctx.lineTo(0, s * 0.45);
    ctx.lineTo(-s * 0.5, s * 0.75);
    ctx.lineTo(-s * 0.9, -s * 0.1);
    ctx.lineTo(-s * 0.35, -s * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const pulse = 0.75 + Math.sin(ship.age * 4) * 0.25;
    ctx.fillStyle = `rgba(255, 176, 58, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, s * 0.05, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  },
};
