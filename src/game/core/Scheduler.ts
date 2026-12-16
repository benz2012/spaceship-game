/** Runs callbacks after a delay, measured in simulation time (pauses with the game). */
export class Scheduler {
  private timers: { remaining: number; run: () => void }[] = [];

  after(seconds: number, run: () => void): void {
    this.timers.push({ remaining: seconds, run });
  }

  update(dt: number): void {
    const due: (() => void)[] = [];
    this.timers = this.timers.filter((t) => {
      t.remaining -= dt;
      if (t.remaining > 0) return true;
      due.push(t.run);
      return false;
    });
    // Run after filtering so callbacks can safely schedule new timers.
    for (const run of due) run();
  }
}
