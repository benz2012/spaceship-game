import type { Vec2 } from '../core/math';
import type { Currency } from '../world/Wallet';

/**
 * Everything needed to put a game back the way it was. Plain JSON: no class
 * instances, so it survives localStorage (or, later, a server) unchanged.
 *
 * Only state that can't be rebuilt from config is stored. The world layout
 * (stations, the enemy ring) comes from config and seeds, so enemies are
 * saved only as "which ones are still waiting to respawn, and for how long",
 * matched back up by their home position.
 *
 * Bump SAVE_VERSION when the shape changes; older saves are then ignored
 * (or migrated in `parseSave`, once there's something worth migrating).
 */
export const SAVE_VERSION = 1;

export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  /** ISO timestamp, for debugging. */
  readonly savedAt: string;
  readonly player: {
    readonly pos: Vec2;
    readonly heading: number;
    readonly health: number;
    readonly wallet: Readonly<Partial<Record<Currency, number>>>;
  };
  /** Purchased level per upgrade id. */
  readonly upgrades: Readonly<Record<string, number>>;
  /** Station ids with a docking license. */
  readonly licenses: readonly string[];
  /** Destroyed enemies and the seconds left until each comes back. */
  readonly respawning: readonly { readonly home: Vec2; readonly seconds: number }[];
  /** Loot still floating in space. */
  readonly pickups: readonly { readonly currency: Currency; readonly amount: number; readonly pos: Vec2 }[];
  /**
   * Missions done (they never come back). A mission in progress isn't saved:
   * after a reload it's simply on offer again. Optional so older saves load.
   */
  readonly missions?: { readonly completed: readonly string[] };
  /** Ids of hidden stations the player has found. Optional so older saves load. */
  readonly discovered?: readonly string[];
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isVec = (v: unknown): v is Vec2 => !!v && typeof v === 'object' && isNum((v as Vec2).x) && isNum((v as Vec2).y);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Validates untrusted JSON. Returns null for anything unusable, so a bad save means a fresh game, not a crash. */
export const parseSave = (raw: unknown): SaveData | null => {
  if (!isObj(raw) || raw.version !== SAVE_VERSION) return null;
  const p = raw.player;
  if (!isObj(p) || !isVec(p.pos) || !isNum(p.heading) || !isNum(p.health) || !isObj(p.wallet)) return null;
  if (!Object.values(p.wallet).every(isNum)) return null;
  if (!isObj(raw.upgrades) || !Object.values(raw.upgrades).every(isNum)) return null;
  if (!Array.isArray(raw.licenses) || !raw.licenses.every((id) => typeof id === 'string')) return null;
  if (!Array.isArray(raw.respawning) || !raw.respawning.every((r) => isObj(r) && isVec(r.home) && isNum(r.seconds)))
    return null;
  if (
    !Array.isArray(raw.pickups) ||
    !raw.pickups.every((k) => isObj(k) && typeof k.currency === 'string' && isNum(k.amount) && isVec(k.pos))
  )
    return null;
  const isIds = (v: unknown): boolean => Array.isArray(v) && v.every((id) => typeof id === 'string');
  if (raw.missions !== undefined && !(isObj(raw.missions) && isIds(raw.missions.completed))) return null;
  if (raw.discovered !== undefined && !isIds(raw.discovered)) return null;
  return raw as unknown as SaveData;
};

/** Stable key for matching a saved enemy back to the one built from config. */
export const homeKey = (home: Vec2): string => `${home.x.toFixed(3)},${home.y.toFixed(3)}`;
