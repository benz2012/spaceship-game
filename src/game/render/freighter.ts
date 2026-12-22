import type { Camera } from '../engine/Camera';
import type { Freighter } from '../world/Freighter';

const AMBER = '255, 179, 71';
/** Container colors, picked per slot so the load looks mismatched and secondhand. */
const CRATES = ['#b5532f', '#7a8a46', '#3f7f86', '#c49a3c', '#8a4f6b', '#5b6f8f'];

/**
 * A long, boxy hauler (about half the size of the repair outpost), parked
 * with a gentle bob: a stack of mismatched containers on a spine, bridge at
 * the stern, idling engines, and nav lights.
 */
export const drawFreighter = (ctx: CanvasRenderingContext2D, f: Freighter, camera: Camera, time: number): void => {
  const ppu = camera.pxPerUnit;
  const c = camera.toScreen(f.pos);
  const docked = f.docked.size > 0;

  // Docking circle: faint unless someone's inside.
  ctx.save();
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${AMBER}, ${docked ? 0.7 : 0.22})`;
  ctx.beginPath();
  ctx.arc(c.x, c.y, f.radius * ppu, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const u = ppu; // draw in world units below
  ctx.save();
  ctx.translate(c.x, c.y + Math.sin(time * 0.8) * 0.03 * u);
  ctx.rotate(f.heading + Math.sin(time * 0.5) * 0.02);

  // Engine glow at the stern (+y in this frame), idling.
  const flicker = 0.8 + 0.2 * Math.sin(time * 23);
  for (const x of [-0.17, 0.17]) {
    const g = ctx.createRadialGradient(x * u, 1.32 * u, 0, x * u, 1.32 * u, 0.28 * u * flicker);
    g.addColorStop(0, 'rgba(255, 190, 120, 0.8)');
    g.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x * u, 1.32 * u, 0.28 * u * flicker, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spine, with a tapered bow.
  ctx.fillStyle = '#5d6470';
  ctx.beginPath();
  ctx.moveTo(-0.16 * u, -1.05 * u);
  ctx.lineTo(0, -1.25 * u);
  ctx.lineTo(0.16 * u, -1.05 * u);
  ctx.lineTo(0.16 * u, 1.2 * u);
  ctx.lineTo(-0.16 * u, 1.2 * u);
  ctx.closePath();
  ctx.fill();

  // Engine nozzles.
  ctx.fillStyle = '#3d424b';
  for (const x of [-0.17, 0.17]) ctx.fillRect((x - 0.08) * u, 1.12 * u, 0.16 * u, 0.16 * u);

  // Containers: two columns either side of the spine, four rows.
  for (let row = 0; row < 4; row++) {
    for (const side of [-1, 1]) {
      const slot = row * 2 + (side > 0 ? 1 : 0);
      ctx.fillStyle = CRATES[(slot * 5 + 3) % CRATES.length];
      const x = side > 0 ? 0.04 : -0.38;
      const y = -0.85 + row * 0.44;
      ctx.fillRect(x * u, y * u, 0.34 * u, 0.4 * u);
      // Ribbing.
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 1; k < 3; k++) {
        ctx.moveTo((x + (0.34 * k) / 3) * u, y * u);
        ctx.lineTo((x + (0.34 * k) / 3) * u, (y + 0.4) * u);
      }
      ctx.stroke();
    }
  }

  // Bridge at the stern, windows lit.
  ctx.fillStyle = '#8b93a1';
  ctx.beginPath();
  ctx.roundRect(-0.3 * u, 0.88 * u, 0.6 * u, 0.3 * u, 0.06 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(127, 216, 255, 0.85)';
  for (let i = 0; i < 4; i++) ctx.fillRect((-0.22 + i * 0.12) * u, 0.93 * u, 0.07 * u, 0.06 * u);

  // Nav lights: red to port, green to starboard, amber beacon on the bow.
  const blink = (period: number, phase: number): boolean => (time + phase) % period < 0.15;
  const light = (x: number, y: number, color: string, on: boolean): void => {
    if (!on) return;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(x * u, y * u, Math.max(1.2, 0.035 * u), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  light(-0.4, 0.3, '#ff4d4d', blink(1.4, 0));
  light(0.4, 0.3, '#5effa0', blink(1.4, 0.7));
  light(0, -1.18, '#ffb347', blink(2.2, 0.3));
  ctx.restore();

  // Name below the circle.
  const label = camera.toScreen({ x: f.pos.x, y: f.pos.y - f.radius - 0.45 });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = `rgba(${AMBER}, ${docked ? 1 : 0.8})`;
  ctx.fillText(f.name.toUpperCase(), label.x, label.y);
  ctx.restore();
};
