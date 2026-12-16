/**
 * Minimal typed publish/subscribe. Lets systems react to things like a ship
 * being destroyed (respawn, score, sound, achievements) without the code that
 * caused it knowing who is listening.
 */
export class EventBus<Events extends object> {
  private handlers: { [K in keyof Events]?: Array<(payload: Events[K]) => void> } = {};

  /** Subscribes; returns an unsubscribe function. */
  on<K extends keyof Events>(type: K, handler: (payload: Events[K]) => void): () => void {
    const list = (this.handlers[type] ??= []);
    list.push(handler);
    return () => {
      this.handlers[type] = list.filter((h) => h !== handler);
    };
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    for (const handler of this.handlers[type] ?? []) handler(payload);
  }
}
