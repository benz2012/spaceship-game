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
  /** Turns the raw stat into the number shown (defaults to the stat itself). */
  readonly display?: (statValue: number) => number;
  readonly levels: readonly UpgradeLevel[];
}


const thrusterStep = { op: 'add', value: 0.75 } as const;
/** Five -0.35 sec steps take time to top speed from 2.5 sec down to 0.75. */
const accelStep = { op: 'add', value: -0.35 } as const;
const maneuverStep = { op: 'add', value: -0.3 } as const;
const magnetStep = { op: 'add', value: 0.2 } as const;
const hullStep = { op: 'add', value: 1 } as const;

/** Ship upgrades sold at stations (weapons are separate items). Order here is display order. */
export const UPGRADES = {
  thrusters: {
    id: 'thrusters',
    name: 'Thrusters',
    description: 'Raises top flight speed',
    target: { kind: 'ship', stat: 'maxSpeed' },
    unit: 'units/sec',
    levels: [
      { cost: { matter: 3 }, modifier: thrusterStep },
      { cost: { matter: 4 }, modifier: thrusterStep },
      { cost: { matter: 6 }, modifier: thrusterStep },
      { cost: { matter: 10 }, modifier: thrusterStep },
      { cost: { matter: 15 }, modifier: thrusterStep },
    ],
  },
  injectors: {
    id: 'injectors',
    name: 'Electron Injectors',
    description: 'Reach top speed faster',
    target: { kind: 'ship', stat: 'accelerationTime' },
    unit: 'sec to top speed',
    levels: [
      { cost: { matter: 3 }, modifier: accelStep },
      { cost: { matter: 4 }, modifier: accelStep },
      { cost: { matter: 6 }, modifier: accelStep },
      { cost: { matter: 10 }, modifier: accelStep },
      { cost: { matter: 15 }, modifier: accelStep },
    ],
  },
  maneuvering: {
    id: 'maneuvering',
    name: 'Nose Jets',
    description: 'Tightens your turning circle',
    target: { kind: 'ship', stat: 'turnRadius' },
    unit: 'units turn radius',
    levels: [
      { cost: { matter: 4 }, modifier: maneuverStep },
      { cost: { matter: 8 }, modifier: maneuverStep },
      { cost: { matter: 12 }, modifier: maneuverStep },
    ],
  },
  hull: {
    id: 'hull',
    name: 'Hull Plating',
    description: 'Raises hull durability',
    target: { kind: 'ship', stat: 'maxHealth' },
    unit: 'hull',
    levels: [
      { cost: { matter: 3 }, modifier: hullStep },
      { cost: { matter: 3 }, modifier: hullStep },
      { cost: { matter: 3 }, modifier: hullStep },
      { cost: { matter: 3 }, modifier: hullStep },
      { cost: { matter: 3 }, modifier: hullStep },
    ],
  },
  magnet: {
    id: 'magnet',
    name: 'Matter Magnet',
    description: 'Distance of attraction',
    target: { kind: 'ship', stat: 'magnetRange' },
    unit: 'units reach',
    levels: [
      { cost: { matter: 3 }, modifier: magnetStep },
      { cost: { matter: 6 }, modifier: magnetStep },
      { cost: { matter: 9 }, modifier: magnetStep },
    ],
  },
} as const satisfies Record<string, UpgradeDefinition>;
