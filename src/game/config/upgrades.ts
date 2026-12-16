import type { StatModifier } from '../core/Stats';
import type { ShipStatKey } from '../world/Ship';
import type { Cost } from '../world/Wallet';

/** What one purchased level costs and changes. */
export interface UpgradeLevel {
  readonly cost: Cost;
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
/** Each level adds 1 max hull (and fills it; see Upgrades.purchase). Starting-zone scale. */
const hullStep = { op: 'add', value: 1 } as const;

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
  hull: {
    id: 'hull',
    name: 'Hull Plating',
    description: 'Raises max hull, and fills the new plating.',
    target: { kind: 'ship', stat: 'maxHealth' },
    unit: 'hull',
    levels: [
      { cost: { matter: 4 }, modifier: hullStep },
      { cost: { matter: 6 }, modifier: hullStep },
      { cost: { matter: 9 }, modifier: hullStep },
      { cost: { matter: 13 }, modifier: hullStep },
      { cost: { matter: 18 }, modifier: hullStep },
    ],
  },
} as const satisfies Record<string, UpgradeDefinition>;
