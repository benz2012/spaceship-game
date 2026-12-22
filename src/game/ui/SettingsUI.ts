import { SheetDrag } from './SheetDrag';
import './station-ui.css';

/** How long the reset button waits for its confirming second tap. */
const CONFIRM_MS = 3000;

/**
 * Settings: a sheet that slides down from the top, opened by tapping the
 * player avatar in the HUD (an invisible button kept over the canvas-drawn
 * avatar). For now it holds a single "Reset game" action that wipes the save,
 * guarded by a second confirming tap.
 */
export class SettingsUI {
  private readonly button: HTMLButtonElement;
  private readonly backdrop: HTMLDivElement;
  private readonly sheet: HTMLElement;
  private opened = false;
  private placed = { x: -1, y: -1, r: -1 };
  private confirmTimer: number | undefined;

  constructor(
    private readonly onReset: () => void,
    /** Testing aid while missions are being balanced. */
    private readonly onResetMissions: () => void,
  ) {
    this.button = document.createElement('button');
    this.button.className = 'avatar-button';
    this.button.setAttribute('aria-label', 'Settings');
    this.button.addEventListener('click', () => this.open());

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'sheet-backdrop';
    this.backdrop.addEventListener('click', () => this.close());

    this.sheet = document.createElement('section');
    this.sheet.className = 'sheet from-top';
    this.sheet.setAttribute('role', 'dialog');
    this.sheet.setAttribute('aria-modal', 'true');
    this.sheet.setAttribute('aria-label', 'Settings');
    this.sheet.addEventListener('click', (e) => this.onSheetClick(e));
    new SheetDrag(this.sheet, this.backdrop, () => this.close(), 'up');

    document.body.append(this.button, this.backdrop, this.sheet);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  /** Keeps the tap target over the avatar the HUD drew (CSS px). */
  placeButton(avatar: { x: number; y: number; r: number }): void {
    const p = this.placed;
    if (p.x === avatar.x && p.y === avatar.y && p.r === avatar.r) return;
    this.placed = { ...avatar };
    const size = avatar.r * 2 + 8; // a little slack around the circle
    Object.assign(this.button.style, {
      left: `${avatar.x - size / 2}px`,
      top: `${avatar.y - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
    });
  }

  open(): void {
    if (this.opened) return;
    this.opened = true;
    this.render();
    this.sheet.classList.add('open');
    this.backdrop.classList.add('visible');
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.disarm();
    this.sheet.classList.remove('open');
    this.backdrop.classList.remove('visible');
  }

  private render(): void {
    this.sheet.innerHTML = `
      <header class="sheet-header">
        <div><h2>Settings</h2></div>
      </header>
      <hr />
      <div class="settings-row">
        <div>
          <div class="settings-title">Reset missions</div>
          <div class="settings-desc">Makes every mission available again and cancels the one in progress. Keeps everything else.</div>
        </div>
        <button class="danger" data-reset-missions>Reset</button>
      </div>
      <div class="settings-row">
        <div>
          <div class="settings-title">Reset game</div>
          <div class="settings-desc">Deletes your saved progress on this device and starts over.</div>
        </div>
        <button class="danger" data-reset>Reset</button>
      </div>
      <button class="sheet-handle" data-close aria-label="Close"></button>`;
  }

  private onSheetClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    if (target.closest('[data-close]')) {
      this.close();
      return;
    }
    if (target.closest('button[data-reset-missions]')) {
      this.onResetMissions();
      this.close();
      return;
    }
    const reset = target.closest<HTMLButtonElement>('button[data-reset]');
    if (!reset) return;
    // First tap arms the button; a second tap within a few seconds resets.
    if (reset.classList.contains('armed')) {
      this.onReset();
      return;
    }
    reset.classList.add('armed');
    reset.textContent = 'Tap to confirm';
    this.confirmTimer = window.setTimeout(() => this.disarm(), CONFIRM_MS);
  }

  private disarm(): void {
    window.clearTimeout(this.confirmTimer);
    const reset = this.sheet.querySelector<HTMLButtonElement>('button[data-reset]');
    if (!reset) return;
    reset.classList.remove('armed');
    reset.textContent = 'Reset';
  }
}
