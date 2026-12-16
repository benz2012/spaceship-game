import type { UpgradeDefinition, UpgradeLevel } from '../config/upgrades';
import type { Ship } from '../world/Ship';

/**
 * The player's purchased upgrade levels. Buying a level spends from the
 * ship's wallet and adds that level's stat modifier, tagged with the
 * upgrade's id, so the whole upgrade can be inspected or removed later.
 */
export class Upgrades {
  private readonly levels = new Map<string, number>();

  constructor(private readonly ship: Ship) {}

  level(def: UpgradeDefinition): number {
    return this.levels.get(def.id) ?? 0;
  }

  /** The next level to buy, or null when maxed. */
  next(def: UpgradeDefinition): UpgradeLevel | null {
    return def.levels[this.level(def)] ?? null;
  }

  canAfford(def: UpgradeDefinition): boolean {
    const next = this.next(def);
    return !!next && !!this.ship.wallet?.canAfford(next.cost);
  }

  purchase(def: UpgradeDefinition): boolean {
    const next = this.next(def);
    if (!next || !this.ship.wallet?.tryPay(next.cost)) return false;
    const maxHullBefore = this.ship.health.max;
    this.ship.stats.addModifier(def.target.stat, { ...next.modifier, source: `upgrade:${def.id}` });
    // Extra max hull arrives as fitted plating: current hull rises by the same
    // amount, so 8/10 + 1 becomes 9/11 rather than 8/11.
    const gained = this.ship.health.max - maxHullBefore;
    if (gained > 0) this.ship.health.heal(gained);
    this.levels.set(def.id, this.level(def) + 1);
    return true;
  }

  /** The stat's value now, and what it would be after buying the next level. */
  preview(def: UpgradeDefinition): { current: number; next: number | null } {
    const stat = this.ship.stats.stat(def.target.stat);
    const current = stat.value;
    const next = this.next(def);
    if (!next) return { current, next: null };
    const remove = stat.addModifier({ ...next.modifier, source: 'preview' });
    const after = stat.value;
    remove();
    return { current, next: after };
  }
}
