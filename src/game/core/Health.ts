/**
 * A depletable pool whose maximum comes from a stat, so max-health upgrades
 * take effect immediately. Current health never exceeds the live maximum.
 */
export class Health {
  private value: number;

  constructor(private readonly maxOf: () => number) {
    this.value = maxOf();
  }

  get max(): number {
    return this.maxOf();
  }

  get current(): number {
    return Math.min(this.value, this.max);
  }

  get fraction(): number {
    return this.max > 0 ? this.current / this.max : 0;
  }

  get depleted(): boolean {
    return this.current <= 0;
  }

  /** Returns the damage actually taken. */
  damage(amount: number): number {
    const before = this.current;
    this.value = Math.max(0, before - amount);
    return before - this.value;
  }

  heal(amount: number): void {
    this.value = Math.min(this.max, this.current + amount);
  }

  /** Sets current health directly (clamped to 0..max). */
  set(value: number): void {
    this.value = Math.max(0, Math.min(this.max, value));
  }

  refill(): void {
    this.value = this.max;
  }
}
