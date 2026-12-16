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

  purchase(stationId: string, cost: Cost): boolean {
    if (this.has(stationId) || !this.wallet.tryPay(cost)) return false;
    this.owned.add(stationId);
    return true;
  }
}
