import type { Weapon } from '../world/Weapon';

const FLASH_SECONDS = 0.2;

/**
 * Round "button" showing one auto-firing weapon: a gun icon, and a ring that
 * fills as the weapon reloads. Lights up while locked on a target and
 * flashes at the moment it fires.
 */
export const drawWeaponIndicator = (
  ctx: CanvasRenderingContext2D,
  weapon: Weapon,
  cx: number,
  cy: number,
  r: number,
): void => {
  const locked = weapon.target !== null;
  const flash = Math.max(0, 1 - weapon.sinceFired / FLASH_SECONDS);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1 + flash * 0.08, 1 + flash * 0.08);

  // Button face
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = locked ? 'rgba(20, 60, 55, 0.75)' : 'rgba(8, 16, 32, 0.55)';
  ctx.fill();
  if (flash > 0) {
    ctx.fillStyle = `rgba(127, 255, 212, ${0.35 * flash})`;
    ctx.fill();
  }

  // Reload ring: track, then progress clockwise from the top.
  const ringR = r - 3;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = flash > 0 ? '#ffffff' : locked ? '#7fffd4' : 'rgba(127, 255, 212, 0.4)';
  ctx.shadowColor = '#7fffd4';
  ctx.shadowBlur = locked || flash > 0 ? 10 : 0;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * weapon.reloadProgress);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Gun icon (side view, muzzle right), ~34 x 20 icon units.
  const k = r / 34;
  ctx.save();
  ctx.translate(-1 * k, -4 * k);
  ctx.scale(k, k);
  ctx.fillStyle = locked ? '#e8fff8' : 'rgba(232, 248, 255, 0.6)';
  ctx.fillRect(-4, -6, 20, 4); // barrel
  ctx.fillRect(16, -7, 3, 6); // muzzle
  ctx.beginPath(); // body
  ctx.roundRect(-15, -9, 20, 11, 3);
  ctx.fill();
  ctx.beginPath(); // grip
  ctx.moveTo(-11, 1);
  ctx.lineTo(-4, 1);
  ctx.lineTo(-7, 13);
  ctx.lineTo(-14, 13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = locked ? '#7fffd4' : 'rgba(255, 255, 255, 0.45)';
  ctx.font = `bold ${Math.max(8, Math.round(9 * k))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AUTO', 0, 17 * k);

  ctx.restore();
};
