import type { Unsubscribe } from "./location";

export interface Clock {
  now(): number;
  onTick(listener: (now: number) => void): Unsubscribe;
}

/** Deterministic clock for tests: time moves only when advance() is called. */
export class FakeClock implements Clock {
  private t: number;
  private listeners = new Set<(now: number) => void>();
  constructor(start: number) {
    this.t = start;
  }
  now(): number {
    return this.t;
  }
  advance(ms: number): void {
    this.t += ms;
    for (const l of [...this.listeners]) l(this.t);
  }
  onTick(listener: (now: number) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
