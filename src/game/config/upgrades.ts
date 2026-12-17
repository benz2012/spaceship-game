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
/** Five -0.25 steps take the turn radius from 2 u down to 0.75 u. */
const maneuverStep = { op: 'add', value: -0.25 } as const;
/** Five +0.5 steps take pickup reach from 1.5 u to 4 u. */
const magnetStep = { op: 'add', value: 0.5 } as const;
/** Each level adds 1 max hull (and fills it; see Upgrades.purchase). Starting-zone scale. */
const hullStep = { op: 'add', value: 1 } as const;

/** Ship upgrades sold at stations (weapons are separate items). Order here is display order. */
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
  maneuvering: {
    id: 'maneuvering',
    name: 'Maneuvering Jets',
    description: 'Tightens your turning circle.',
    target: { kind: 'ship', stat: 'turnRadius' },
    unit: 'u turn radius',
    levels: [
      { cost: { matter: 3 }, modifier: maneuverStep },
      { cost: { matter: 5 }, modifier: maneuverStep },
      { cost: { matter: 8 }, modifier: maneuverStep },
      { cost: { matter: 12 }, modifier: maneuverStep },
      { cost: { matter: 16 }, modifier: maneuverStep },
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
  magnet: {
    id: 'magnet',
    name: 'Matter Magnet',
    description: 'Pulls in Matter from further away.',
    target: { kind: 'ship', stat: 'magnetRange' },
    unit: 'u reach',
    levels: [
      { cost: { matter: 2 }, modifier: magnetStep },
      { cost: { matter: 4 }, modifier: magnetStep },
      { cost: { matter: 6 }, modifier: magnetStep },
      { cost: { matter: 9 }, modifier: magnetStep },
      { cost: { matter: 12 }, modifier: magnetStep },
    ],
  },
} as const satisfies Record<string, UpgradeDefinition>;
