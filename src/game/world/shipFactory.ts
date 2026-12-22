import { SHIPS } from '../config/ships';
import { WEAPONS } from '../config/weapons';
import type { Vec2 } from '../core/math';
import type { Input } from '../engine/Input';
import { playerHull, sentryHull } from '../render/hulls';
import { PlayerController, TurretController } from './controllers';
import { Ship } from './Ship';
import { Wallet } from './Wallet';
import { Weapon } from './Weapon';

/** Assembles ships from blueprints: stats + hull + controller + weapons. */

export const createPlayerShip = (input: Input, position: Vec2): Ship =>
  new Ship({
    type: 'player',
    name: SHIPS.player.name,
    faction: 'player',
    stats: SHIPS.player.stats,
    radius: SHIPS.player.radius,
    hull: playerHull,
    controller: new PlayerController(input),
    weapons: SHIPS.player.weapons.map((id) => new Weapon(WEAPONS[id])),
    position,
    wallet: new Wallet(),
    targetOrder: SHIPS.player.targetOrder,
  });

/** `respawns: false` for one-off sentries, e.g. ones a mission places. */
export const createSentry = (position: Vec2, respawns = true): Ship =>
  new Ship({
    type: 'sentry',
    name: SHIPS.sentry.name,
    faction: 'hostile',
    stats: SHIPS.sentry.stats,
    radius: SHIPS.sentry.radius,
    hull: sentryHull,
    controller: new TurretController(),
    weapons: SHIPS.sentry.weapons.map((id) => new Weapon(WEAPONS[id])),
    position,
    loot: SHIPS.sentry.loot,
    respawnSeconds: respawns ? SHIPS.sentry.respawnSeconds : null,
    targetOrder: SHIPS.sentry.targetOrder,
  });
