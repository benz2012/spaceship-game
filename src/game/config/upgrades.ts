import type { StatModifier } from '../core/Stats';
import type { ShipStatKey } from '../world/Ship';
import type { Currency } from '../world/Wallet';

/** What one purchased level costs and changes. */
export interface UpgradeLevel {
  readonly cost: Readonly<Partial<Record<Currency, number>>>;
  /** Applied on top of everything else; `source` is filled in automatically. */
  readonly modifier: Omit<StatModifier, 'source'>;
}

export interface UpgradeDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Which stat it changes. Only ship stats for now; weapon stats can be added the same way. */
  readonly target: { readonly kind: 'ship'; readonly stat: ShipStatKey };
  /** How to show the stat's value, e.g. "4.8 u/s". */
  readonly unit: string;
  readonly levels: readonly UpgradeLevel[];
}

/** Five +0.8 steps take the starting 4 u/s back to 8 u/s. */
const thrusterStep = { op: 'add', value: 0.8 } as const;

/** Everything purchasable at stations. Order here is display order. */
export const UPGRADES = {
  thrusters: {
    id: 'thrusters',
    name: 'Thrusters',
    description: 'Raises top flight speed.',
    target: { kind: 'ship', stat: 'maxSpeed' },
    unit: 'u/s',
    levels: [
      { cost: { matter: 3 }, modifier: thrusterStep },
      { cost: { matter: 5 }, modifier: thrusterStep },
      { cost: { matter: 8 }, modifier: thrusterStep },
      { cost: { matter: 12 }, modifier: thrusterStep },
      { cost: { matter: 16 }, modifier: thrusterStep },
    ],
  },
} as const satisfies Record<string, UpgradeDefinition>;
