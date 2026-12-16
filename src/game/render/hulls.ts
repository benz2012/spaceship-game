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

/**
 * Station Sentry: an anchored gun platform. The octagonal base and its
 * mooring struts stay fixed in space; only the turret on top swivels to
 * track you, and its barrels kick back each time it fires.
 */
export const sentryHull: Hull = {
  draw(ctx, ship, unit) {
    const s = unit * 0.5;
    const hit = ship.hitFlash > 0;

    // --- Fixed base: undo the heading rotation so it never turns. ---
    ctx.save();
    ctx.rotate(-ship.heading);

    // Mooring struts out to four anchor pads (diagonals).
    ctx.strokeStyle = '#56606f';
    ctx.lineWidth = Math.max(1.5, s * 0.1);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const x = Math.cos(a) * s * 1.05;
      const y = Math.sin(a) * s * 1.05;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = '#3b4350';
      ctx.fillRect(x - s * 0.11, y - s * 0.11, s * 0.22, s * 0.22);
    }

    // Octagonal deck.
    ctx.fillStyle = flash(ship, '#2c333e');
    ctx.strokeStyle = '#8794a6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      const r = s * 0.78;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hazard ring and blinking corner lights (staggered per sentry).
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.35)';
    ctx.setLineDash([s * 0.12, s * 0.1]);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const blink = Math.sin(ship.age * 3 + ship.id) > 0.6;
    ctx.fillStyle = blink ? '#ffb347' : '#5a4a32';
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.7, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // --- Turret: rotates with heading (nose = -y). ---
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
  },
};
