import type { Screen } from '../engine/Screen';
import type { Ship } from '../world/Ship';
import { drawWeaponIndicator } from './WeaponIndicator';

/** Screen-space overlay: health and position up top, weapons bottom-left. */
export class Hud {
  constructor(private readonly screen: Screen) {}

  render(ctx: CanvasRenderingContext2D, player: Ship): void {
    const { width, height, safe } = this.screen;
    const cx = width / 2;
    const top = safe.top + 12;

    // Health bar
    const barW = 160;
    const frac = player.health.fraction;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(cx - barW / 2, top, barW, 8);
    ctx.fillStyle = frac > 0.5 ? '#5ee08a' : frac > 0.25 ? '#ffc94d' : '#ff5a6e';
    ctx.fillRect(cx - barW / 2, top, barW * frac, 8);

    // Position readout (world units, rounded). `|| 0` turns -0 into 0.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const x = Math.round(player.pos.x) || 0;
    const y = Math.round(player.pos.y) || 0;
    ctx.fillText(`X ${x}   Y ${y}`, cx, top + 16);

    // Weapons, bottom-left, one button per mounted weapon.
    const r = 34;
    player.weapons.forEach((weapon, i) => {
      drawWeaponIndicator(ctx, weapon, safe.left + 20 + r + i * (r * 2 + 12), height - safe.bottom - 20 - r, r);
    });

    if (player.frozen) {
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('SYSTEMS REBOOTING', cx, height * 0.3);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText(String(Math.ceil(player.frozenFor)), cx, height * 0.3 + 36);
    }
  }
}
