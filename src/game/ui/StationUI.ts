import { MINIMAP } from '../config/tuning';
import { UPGRADES, type UpgradeDefinition } from '../config/upgrades';
import type { Licenses } from '../progression/Licenses';
import type { Upgrades } from '../progression/Upgrades';
import type { Ship } from '../world/Ship';
import { RepairOutpost } from '../world/RepairOutpost';
import { SpaceStation } from '../world/SpaceStation';
import { Freighter } from '../world/Freighter';
import { TradingHub } from '../world/TradingHub';
import type { Missions } from '../world/Missions';
import type { MissionDefinition } from '../config/missions';
import { formatClock } from '../hud/MissionTracker';
import type { DockableStation } from '../world/Station';
import { costEntries, type Cost } from '../world/Wallet';
import { POSITION_ICON_SVG } from '../render/position';
import { SheetDrag } from './SheetDrag';
import './station-ui.css';

const MATTER_ICON =
  '<svg class="matter-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8c3.2.1 6.6 2 7.4 5.4.8 3.2-.6 7-3.5 8.9-2.7 1.8-6.6 1.9-9.1-.3C2.3 13.9 1.4 10.3 2.6 7.3 3.7 4.2 6.7 1.7 10 1.8Z" fill="#8a8f98" stroke="#5b606a"/><circle cx="7.2" cy="7" r="2.2" fill="#cdd2da" opacity=".55"/></svg>';

const THRUSTER_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 17 14H7L12 2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 16.5h6M10 19.5h4M11.2 22h1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

const HULL_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 19.5 5.5v6c0 4.6-3.1 8.4-7.5 10-4.4-1.6-7.5-5.4-7.5-10v-6L12 2.5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 8v7M8.5 11.5h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

const INJECTOR_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 5 13.5h6L10 22l9-12h-6.5L13 2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

const MANEUVER_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19c0-7 4-12 12-12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M13.5 3.8 17.2 7l-3.4 3.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5" cy="19" r="1.6" fill="currentColor"/></svg>';

const MAGNET_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v8a6 6 0 0 0 12 0V4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M6 8h3M15 8h3M9 4v8a3 3 0 0 0 6 0V4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/** Card icon per upgrade id. */
const UPGRADE_ICONS: Record<string, string> = {
  thrusters: THRUSTER_ICON,
  injectors: INJECTOR_ICON,
  maneuvering: MANEUVER_ICON,
  hull: HULL_ICON,
  magnet: MAGNET_ICON,
};

const LICENSE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="11" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.8 16.2c.7-1.6 1.8-2.3 3.2-2.3s2.5.7 3.2 2.3M14 10h4M14 13.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

const LOCK_ICON =
  '<svg class="lock-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';

const esc = (s: string): string => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const num = (n: number): string => String(Number(n.toFixed(2)));
const price = (cost: Cost): string =>
  costEntries(cost)
    .map(([, amount]) => `${MATTER_ICON}<span>${amount}</span>`)
    .join('');

/**
 * DOM overlay for docking at a station: a tappable hint at the bottom of the
 * screen while docked, which opens a bottom sheet with station info and its
 * services. A space station's upgrades stay locked until its docking license
 * is bought; a repair outpost's sheet shows its repair service.
 */
export class StationUI {
  private readonly hint: HTMLButtonElement;
  private readonly backdrop: HTMLDivElement;
  private readonly sheet: HTMLElement;
  private station: DockableStation | null = null;
  private opened = false;

  constructor(
    private readonly player: Ship,
    private readonly upgrades: Upgrades,
    private readonly licenses: Licenses,
    private readonly missions: Missions,
  ) {
    // Keep the hint clear of the minimap in the bottom-left corner.
    document.documentElement.style.setProperty('--minimap-space', `${10 + MINIMAP.radiusPx * 2 + 12}px`);

    this.hint = document.createElement('button');
    this.hint.className = 'station-hint';
    this.hint.addEventListener('click', () => this.open());

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'sheet-backdrop';
    this.backdrop.addEventListener('click', () => this.close());

    this.sheet = document.createElement('section');
    this.sheet.className = 'sheet';
    this.sheet.setAttribute('role', 'dialog');
    this.sheet.setAttribute('aria-modal', 'true');
    this.sheet.addEventListener('click', (e) => this.onSheetClick(e));
    new SheetDrag(this.sheet, this.backdrop, () => this.close());

    document.body.append(this.hint, this.backdrop, this.sheet);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  dock(station: DockableStation): void {
    this.station = station;
    this.hint.innerHTML = `
      <span class="hint-text">
        <span class="hint-title">${esc(station.name)}</span>
        <span class="hint-sub">Docked · tap to open</span>
      </span>
      <span class="hint-chevron" aria-hidden="true"></span>`;
    this.hint.setAttribute('aria-label', `Open ${station.name}`);
    this.hint.classList.add('visible');
  }

  undock(station: DockableStation): void {
    if (station !== this.station) return;
    this.close();
    this.station = null;
    this.hint.classList.remove('visible');
  }

  open(): void {
    if (!this.station) return;
    this.opened = true;
    this.render();
    this.sheet.scrollTop = 0;
    this.sheet.classList.add('open');
    this.backdrop.classList.add('visible');
    this.hint.classList.remove('visible');
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.sheet.classList.remove('open');
    this.backdrop.classList.remove('visible');
    if (this.station) this.hint.classList.add('visible');
  }

  /** Re-render if open, e.g. after the balance changed. */
  refresh(): void {
    if (this.opened) this.render();
  }

  private onSheetClick(e: MouseEvent): void {
    const station = this.station;
    const target = e.target as HTMLElement;
    if (!station) return;
    if (target.closest('[data-close]')) {
      this.close();
      return;
    }
    const accept = target.closest<HTMLButtonElement>('button[data-accept]');
    if (accept) {
      if (this.missions.accept(accept.dataset.accept!)) this.close();
      return;
    }
    if (!(station instanceof SpaceStation)) return;
    if (target.closest('button[data-license]')) {
      if (this.licenses.purchase(station.id, station.licenseCost)) this.renderAndFlash('license');
      return;
    }
    const buy = target.closest<HTMLButtonElement>('button[data-upgrade]');
    if (!buy || !this.licenses.has(station.id)) return;
    const def = (UPGRADES as Record<string, UpgradeDefinition>)[buy.dataset.upgrade!];
    if (def && this.upgrades.purchase(def)) this.renderAndFlash(def.id);
  }

  private renderAndFlash(cardId: string): void {
    this.render();
    this.sheet.querySelector(`[data-card="${cardId}"]`)?.classList.add('just-bought');
  }

  private render(): void {
    const station = this.station;
    if (!station) return;
    const matter = this.player.wallet?.get('matter') ?? 0;
    const licensed = station instanceof SpaceStation && this.licenses.has(station.id);
    this.sheet.innerHTML = `
      <button class="sheet-handle" data-close aria-label="Close"></button>
      <header class="sheet-header">
        <div>
          <h2>${esc(station.name)}${licensed ? '<span class="licensed-badge">Licensed</span>' : ''}</h2>
          <p class="sheet-desc">${esc(station.description)}</p>
          <p class="sheet-coords" aria-label="Position ${num(station.pos.x)}, ${num(station.pos.y)}">${num(station.pos.x)}${POSITION_ICON_SVG}${num(station.pos.y)}</p>
        </div>
        ${this.renderHeaderAside(station, matter)}
      </header>
      ${this.renderServices(station, licensed)}`;
  }

  /** The part below the divider, which depends on what kind of station this is. */
  private renderServices(station: DockableStation, licensed: boolean): string {
    if (station instanceof SpaceStation)
      return `
      <hr />
      <h3 class="sheet-section">Upgrades</h3>
      <ul class="upgrades ${licensed ? '' : 'locked'}">
        ${licensed ? '' : this.renderLicense(station)}
        ${Object.values(UPGRADES)
          .map((def) => this.renderUpgrade(def, licensed))
          .join('')}
      </ul>`;
    if (station instanceof Freighter)
      return `
      <hr />
      <h3 class="sheet-section">Contract</h3>
      ${this.missions
        .offeredAt(station.id)
        .map((def) => this.renderMission(def))
        .join('')}`;
    if (station instanceof TradingHub)
      return `
      <hr />
      <h3 class="sheet-section">Trading Floor</h3>
      <p class="sheet-note">No open contracts for an unregistered pilot.</p>`;
    return '';
  }

  /** A mission card: the offer with Accept, or how it's going, or done. */
  private renderMission(def: MissionDefinition): string {
    const status = this.missions.status(def.id);
    const chip = { available: 'Job', active: 'In progress', complete: 'Done' }[status];
    const text =
      status === 'available'
        ? def.briefing.map((p) => `<p class="mission-text">${esc(p)}</p>`).join('')
        : `<p class="mission-text">${esc(status === 'active' ? def.activeText : def.doneText)}</p>`;
    const foot =
      status === 'available'
        ? `<div class="mission-foot">
            <span class="mission-terms">
              <span class="mission-reward"><small>Reward</small>${price(def.reward)}</span>
              <span class="mission-reward"><small>Time</small>${formatClock(def.timeLimitSeconds)}</span>
            </span>
            <button class="mission-accept" data-accept="${def.id}">${esc(def.acceptLabel)}</button>
          </div>`
        : '';
    return `
      <article class="mission is-${status}" data-card="mission-${def.id}">
        <div class="mission-head">
          <span class="mission-title">${esc(def.title)}</span>
          <span class="mission-chip">${chip}</span>
        </div>
        ${text}
        ${foot}
      </article>`;
  }

  /**
   * Top-right of the header: your Matter at a space station (you shop there);
   * the trade rate, stacked, at a repair outpost.
   */
  private renderHeaderAside(station: DockableStation, matter: number): string {
    if (station instanceof RepairOutpost) {
      const heal = num(station.stats.get('healthPerMatter'));
      return `
        <div class="trade-rate" aria-label="1 Matter for ${heal} hull">
          <span class="trade-from">${MATTER_ICON}1</span>
          <span class="trade-arrow" aria-hidden="true">↓</span>
          <span class="trade-to">${heal} <small>hull</small></span>
        </div>`;
    }
    if (!(station instanceof SpaceStation)) return '';
    return `
        <div class="sheet-balance" aria-label="Your Matter: ${matter}">
          <span class="balance-label">Your Matter</span>
          <span class="balance-amount">${MATTER_ICON}${matter}</span>
        </div>`;
  }

  private renderLicense(station: SpaceStation): string {
    const affordable = this.licenses.canAfford(station.licenseCost);
    return `
      <li class="upgrade license" data-card="license">
        <div class="upgrade-icon">${LICENSE_ICON}</div>
        <div class="upgrade-body">
          <div class="upgrade-title">Docking License</div>
          <div class="upgrade-desc">Required to buy upgrades at ${esc(station.name)}. One-time fee.</div>
        </div>
        <button class="buy" data-license ${affordable ? '' : 'disabled'}>${price(station.licenseCost)}</button>
      </li>`;
  }

  private renderUpgrade(def: UpgradeDefinition, licensed: boolean): string {
    const level = this.upgrades.level(def);
    const max = def.levels.length;
    const next = this.upgrades.next(def);
    const shown = def.display ?? ((v: number) => v);
    const raw = this.upgrades.preview(def);
    const current = shown(raw.current);
    const after = raw.next === null ? null : shown(raw.next);
    const pips = def.levels.map((_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('');
    const stat =
      after === null
        ? `<b>${num(current)}</b> ${esc(def.unit)}`
        : `${num(current)} → <b>${num(after)}</b> ${esc(def.unit)}`;
    let action: string;
    if (!next) action = `<span class="maxed">MAX</span>`;
    else if (!licensed) action = `<span class="locked-action" title="Requires docking license">${LOCK_ICON}</span>`;
    else
      action = `<button class="buy" data-upgrade="${def.id}" ${this.upgrades.canAfford(def) ? '' : 'disabled'}>${price(next.cost)}</button>`;
    return `
      <li class="upgrade ${licensed ? '' : 'is-locked'}" data-card="${def.id}">
        <div class="upgrade-icon">${UPGRADE_ICONS[def.id] ?? THRUSTER_ICON}</div>
        <div class="upgrade-body">
          <div class="upgrade-title">${esc(def.name)} <span class="upgrade-level">Lv ${level}/${max}</span></div>
          <div class="upgrade-desc">${esc(def.description)}</div>
          <div class="pips">${pips}</div>
          <div class="upgrade-stat">${stat}</div>
        </div>
        ${action}
      </li>`;
  }
}
