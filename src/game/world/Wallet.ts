/** Every kind of currency in the game. Add new ones here. */
export type Currency = 'matter';

/** A price, possibly in several currencies, e.g. `{ matter: 5 }`. */
export type Cost = Readonly<Partial<Record<Currency, number>>>;

export const costEntries = (cost: Cost): [Currency, number][] => Object.entries(cost) as [Currency, number][];

/** Currency balances held by a player (or anything else that can earn/spend). */
export class Wallet {
  private readonly balances: Record<Currency, number> = { matter: 0 };

  get(currency: Currency): number {
    return this.balances[currency];
  }

  /** Sets a balance directly (loading a save). */
  set(currency: Currency, amount: number): void {
    this.balances[currency] = amount;
  }

  /** All balances, e.g. for saving. */
  all(): Readonly<Record<Currency, number>> {
    return { ...this.balances };
  }

  add(currency: Currency, amount: number): void {
    this.balances[currency] += amount;
  }

  /** Deducts and returns true only if the balance covers it. */
  trySpend(currency: Currency, amount: number): boolean {
    if (this.balances[currency] < amount) return false;
    this.balances[currency] -= amount;
    return true;
  }

  canAfford(cost: Cost): boolean {
    return costEntries(cost).every(([currency, amount]) => this.balances[currency] >= amount);
  }

  /** Pays a whole cost, or nothing at all if any part isn't covered. */
  tryPay(cost: Cost): boolean {
    if (!this.canAfford(cost)) return false;
    for (const [currency, amount] of costEntries(cost)) this.balances[currency] -= amount;
    return true;
  }
}
