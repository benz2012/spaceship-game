import { Input } from './Input';
import { Loop } from './Loop';
import { Screen } from './Screen';
import { Ship } from './Ship';
import { Starfield } from './Starfield';

/** Top-level game: owns the systems and wires update/render together. */
export class Game {
  private readonly screen: Screen;
  private readonly input: Input;
  private readonly loop: Loop;
  private readonly stars: Starfield;
  private readonly ship: Ship;

  constructor(canvas: HTMLCanvasElement) {
    this.screen = new Screen(canvas);
    this.input = new Input(canvas);
    this.stars = new Starfield(160, this.screen.width, this.screen.height);
    this.ship = new Ship(this.screen.width / 2, this.screen.height / 2);
    this.loop = new Loop(
      (dt) => this.update(dt),
      () => this.render(),
    );
  }

  start(): void {
    this.loop.start();
  }

  private update(dt: number): void {
    const { width, height } = this.screen;
    this.ship.update(dt, this.input.axis(), this.screen);
    this.stars.update(dt, this.ship.vel, width, height);
  }

  private render(): void {
    const { ctx, width, height } = this.screen;
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, width, height);

    this.stars.render(ctx);
    this.ship.render(ctx);
    this.input.joystick.render(ctx);

    if (!this.input.joystick.active) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Touch anywhere and drag to fly', width / 2, height - 32);
    }
  }
}
