import { parseSave, type SaveData } from './SaveData';

/**
 * Where saves live. localStorage for now (no accounts needed); swapping in a
 * server later only means another implementation of these three methods.
 * Storage can be unavailable (private browsing, quota), so every call is
 * best-effort and never throws.
 */
export class SaveStore {
  constructor(private readonly key = 'spaceship-game:save') {}

  load(): SaveData | null {
    try {
      const text = localStorage.getItem(this.key);
      if (!text) return null;
      const data = parseSave(JSON.parse(text));
      if (!data) console.warn('Ignoring an unreadable or outdated save.');
      return data;
    } catch (err) {
      console.warn('Could not load the save:', err);
      return null;
    }
  }

  save(data: SaveData): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(data));
    } catch (err) {
      console.warn('Could not save the game:', err);
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(this.key);
    } catch (err) {
      console.warn('Could not clear the save:', err);
    }
  }
}
