/**
 * Measures how long each step of a request takes, for finding what's slow.
 *
 *   const timer = new StepTimer();
 *   await fetchPage(); timer.mark("fetch");
 *   parse();           timer.mark("parse");
 *   res.setHeader("Server-Timing", timer.header());
 *
 * The Server-Timing header shows up in the browser: DevTools > Network > (request) > Timing.
 * summary() goes in the server log, which you can read on Render's Logs tab.
 */
export class StepTimer {
  private last = performance.now();
  private readonly started = this.last;
  private readonly steps: [string, number][] = [];

  mark(step: string): void {
    const now = performance.now();
    this.steps.push([step, now - this.last]);
    this.last = now;
  }

  header(): string {
    return this.steps.map(([step, ms]) => `${step};dur=${ms.toFixed(0)}`).join(", ");
  }

  summary(): string {
    const total = performance.now() - this.started;
    return `${total.toFixed(0)} ms (${this.steps.map(([step, ms]) => `${step} ${ms.toFixed(0)}`).join(", ")})`;
  }
}
