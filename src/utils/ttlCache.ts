// A small in-memory cache with a time limit, used to avoid downloading the same rides twice in a
// short time (for example, two searches for the same date, or a search followed by the Watched
// Searches page). Pure and clock-injectable, so it is tested without Firestore.
//
//   • A value is reused for ttlMs after it was fetched.
//   • Calls made while a fetch is in flight share that fetch.
//   • { fresh: true } always fetches again (the Refresh buttons use this).
//   • Failures are never cached.
//   • invalidate() / clear() forget values; a fetch already in flight is then not stored.

export interface CacheOptions {
  fresh?: boolean;
}

export class TtlCache<T> {
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly values = new Map<string, { value: T; fetchedAt: number }>();
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(ttlMs: number, now: () => number = Date.now) {
    this.ttlMs = ttlMs;
    this.now = now;
  }

  get(key: string, load: () => Promise<T>, options: CacheOptions = {}): Promise<T> {
    if (!options.fresh) {
      const hit = this.values.get(key);
      if (hit && this.now() - hit.fetchedAt < this.ttlMs) return Promise.resolve(hit.value);
      const pending = this.inFlight.get(key);
      if (pending) return pending;
    }

    const request: Promise<T> = load().then(
      (value) => {
        if (this.inFlight.get(key) === request) {
          this.inFlight.delete(key);
          this.values.set(key, { value, fetchedAt: this.now() });
        }
        return value;
      },
      (error: unknown) => {
        if (this.inFlight.get(key) === request) this.inFlight.delete(key);
        throw error;
      },
    );
    this.inFlight.set(key, request);
    return request;
  }

  invalidate(key: string): void {
    this.values.delete(key);
    this.inFlight.delete(key);
  }

  clear(): void {
    this.values.clear();
    this.inFlight.clear();
  }
}
