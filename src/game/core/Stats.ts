/**
 * Stats with stackable modifiers, so upgrades, consumables and buffs can
 * change a value without touching its base number.
 *
 *   value = (base + sum of 'add' modifiers) * product of 'mul' modifiers
 *
 * Every modifier names its `source` (e.g. 'upgrade:armor-1',
 * 'consumable:overdrive') so everything one source applied can be removed
 * together, e.g. when a timed buff ends or an item is unequipped.
 */
export interface StatModifier {
  readonly op: 'add' | 'mul';
  readonly value: number;
  readonly source: string;
}

export class Stat {
  private modifiers: StatModifier[] = [];

  constructor(public base: number) {}

  get value(): number {
    let added = 0;
    let multiplier = 1;
    for (const m of this.modifiers) {
      if (m.op === 'add') added += m.value;
      else multiplier *= m.value;
    }
    return (this.base + added) * multiplier;
  }

  /** Applies a modifier. Returns a function that removes exactly this one. */
  addModifier(mod: StatModifier): () => void {
    this.modifiers.push(mod);
    return () => {
      this.modifiers = this.modifiers.filter((m) => m !== mod);
    };
  }

  removeSource(source: string): void {
    this.modifiers = this.modifiers.filter((m) => m.source !== source);
  }
}

/** A named set of stats, e.g. a ship's or a weapon's. */
export class Stats<K extends string> {
  private readonly stats = {} as Record<K, Stat>;

  constructor(base: Readonly<Record<K, number>>) {
    for (const key of Object.keys(base) as K[]) this.stats[key] = new Stat(base[key]);
  }

  get(key: K): number {
    return this.stats[key].value;
  }

  stat(key: K): Stat {
    return this.stats[key];
  }

  addModifier(key: K, mod: StatModifier): () => void {
    return this.stats[key].addModifier(mod);
  }

  /** Removes every modifier a source applied, across all stats. */
  removeSource(source: string): void {
    for (const key of Object.keys(this.stats) as K[]) this.stats[key].removeSource(source);
  }
}
