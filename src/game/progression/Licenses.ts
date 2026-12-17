import type { Cost, Wallet } from '../world/Wallet';

/** Docking licenses the player has bought, by station id. */
export class Licenses {
  private readonly owned = new Set<string>();

  constructor(private readonly wallet: Wallet) {}

  has(stationId: string): boolean {
    return this.owned.has(stationId);
  }

  canAfford(cost: Cost): boolean {
    return this.wallet.canAfford(cost);
  }

  /** Owned station ids, e.g. for saving. */
  list(): string[] {
    return [...this.owned];
  }

  /** Grants licenses without paying (loading a save). */
  restore(stationIds: readonly string[]): void {
    for (const id of stationIds) this.owned.add(id);
  }

  purchase(stationId: string, cost: Cost): boolean {
    if (this.has(stationId) || !this.wallet.tryPay(cost)) return false;
    this.owned.add(stationId);
    return true;
  }
}
