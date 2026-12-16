/** Every kind of currency in the game. Add new ones here. */
export type Currency = 'matter';

/** Currency balances held by a player (or anything else that can earn/spend). */
export class Wallet {
  private readonly balances: Record<Currency, number> = { matter: 0 };

  get(currency: Currency): number {
    return this.balances[currency];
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
}
