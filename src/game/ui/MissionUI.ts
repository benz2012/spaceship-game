import type { MissionDefinition, MissionFailure } from '../config/missions';
import { costEntries } from '../world/Wallet';
import './station-ui.css';

const esc = (s: string): string => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/**
 * Mission announcements: a short banner when a mission starts, and a card
 * when it's completed or fails (tap to dismiss; it also goes away on its own).
 */
export class MissionUI {
  private readonly banner: HTMLDivElement;
  private hideTimer = 0;

  constructor() {
    this.banner = document.createElement('div');
    this.banner.className = 'mission-banner';
    this.banner.setAttribute('role', 'status');
    this.banner.addEventListener('click', () => this.hide());
    document.body.append(this.banner);
  }

  accepted(def: MissionDefinition, destination: string): void {
    this.show('accepted', 'Mission accepted', def.title, `Follow the route to ${destination}.`, 3.5);
  }

  completed(def: MissionDefinition): void {
    const reward = costEntries(def.reward)
      .map(([currency, amount]) => `+${amount} ${currency[0].toUpperCase()}${currency.slice(1)}`)
      .join(' · ');
    this.show('complete', 'Mission complete', def.title, def.completeText, 10, reward);
  }

  failed(def: MissionDefinition, reason: MissionFailure): void {
    this.show('failed', 'Mission failed', def.title, `${def.failText[reason]} Return to the freighter to try again.`, 8);
  }

  /** Clears the "mission accepted" banner early (e.g. so it doesn't cover a warning); results stay. */
  dismissInfo(): void {
    if (this.banner.classList.contains('is-accepted')) this.hide();
  }

  private show(kind: string, kicker: string, title: string, text: string, seconds: number, reward?: string): void {
    this.banner.className = `mission-banner is-${kind}`;
    this.banner.innerHTML = `
      <span class="mission-kicker">${esc(kicker)}</span>
      <strong class="mission-banner-title">${esc(title)}</strong>
      <span class="mission-banner-text">${esc(text)}</span>
      ${reward ? `<span class="mission-banner-reward">${esc(reward)}</span>` : ''}`;
    // Restart the slide-in even if a banner was already showing.
    void this.banner.offsetWidth;
    this.banner.classList.add('visible');
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.hide(), seconds * 1000);
  }

  private hide(): void {
    this.banner.classList.remove('visible');
  }
}
