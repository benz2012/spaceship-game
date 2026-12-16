import { SHIPS } from '../config/ships';
import { WEAPONS } from '../config/weapons';
import type { Vec2 } from '../core/math';
import type { Input } from '../engine/Input';
import { playerHull, raiderHull } from '../render/hulls';
import { PlayerController, TurretController } from './controllers';
import { Ship } from './Ship';
import { Wallet } from './Wallet';
import { Weapon } from './Weapon';

/** Assembles ships from blueprints: stats + hull + controller + weapons. */

export const createPlayerShip = (input: Input, position: Vec2): Ship =>
  new Ship({
    faction: 'player',
    stats: SHIPS.player.stats,
    radius: SHIPS.player.radius,
    hull: playerHull,
    controller: new PlayerController(input),
    weapons: SHIPS.player.weapons.map((id) => new Weapon(WEAPONS[id])),
    position,
    wallet: new Wallet(),
  });

export const createRaider = (position: Vec2): Ship =>
  new Ship({
    faction: 'hostile',
    stats: SHIPS.raider.stats,
    radius: SHIPS.raider.radius,
    hull: raiderHull,
    controller: new TurretController(),
    weapons: SHIPS.raider.weapons.map((id) => new Weapon(WEAPONS[id])),
    position,
    loot: SHIPS.raider.loot,
    respawnSeconds: SHIPS.raider.respawnSeconds,
  });
