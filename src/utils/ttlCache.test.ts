import { describe, expect, it } from "vitest";
import { TtlCache } from "./ttlCache";

// A fake clock and a loader that counts its calls.
function setup(ttlMs = 60_000) {
  let now = 1_000_000;
  const clock = { advance: (ms: number) => (now += ms) };
  const cache = new TtlCache<string>(ttlMs, () => now);
  let calls = 0;
  const load = (value = "v") => () => {
    calls += 1;
    return Promise.resolve(`${value}${calls}`);
  };
  return { cache, clock, load, calls: () => calls };
}

describe("TtlCache", () => {
  it("reuses a value within the time limit", async () => {
    const { cache, clock, load, calls } = setup();
    expect(await cache.get("2026-12-04", load())).toBe("v1");
    clock.advance(59_000);
    expect(await cache.get("2026-12-04", load())).toBe("v1");
    expect(calls()).toBe(1);
  });

  it("fetches again once the time limit has passed", async () => {
    const { cache, clock, load, calls } = setup();
    await cache.get("d", load());
    clock.advance(60_000);
    expect(await cache.get("d", load())).toBe("v2");
    expect(calls()).toBe(2);
  });

  it("keeps different keys apart", async () => {
    const { cache, load } = setup();
    expect(await cache.get("a", load())).toBe("v1");
    expect(await cache.get("b", load())).toBe("v2");
    expect(await cache.get("a", load())).toBe("v1");
  });

  it("always fetches when asked for a fresh value, and stores it", async () => {
    const { cache, load, calls } = setup();
    await cache.get("d", load());
    expect(await cache.get("d", load(), { fresh: true })).toBe("v2");
    expect(await cache.get("d", load())).toBe("v2");
    expect(calls()).toBe(2);
  });

  it("shares one fetch between calls made while it is in flight", async () => {
    const { cache, load, calls } = setup();
    const [a, b] = await Promise.all([cache.get("d", load()), cache.get("d", load())]);
    expect(a).toBe("v1");
    expect(b).toBe("v1");
    expect(calls()).toBe(1);
  });

  it("never caches a failure", async () => {
    const { cache, load } = setup();
    await expect(cache.get("d", () => Promise.reject(new Error("offline")))).rejects.toThrow("offline");
    expect(await cache.get("d", load())).toBe("v1");
  });

  it("forgets values on invalidate and clear", async () => {
    const { cache, load, calls } = setup();
    await cache.get("a", load());
    await cache.get("b", load());
    cache.invalidate("a");
    await cache.get("a", load());
    expect(calls()).toBe(3);
    cache.clear();
    await cache.get("b", load());
    expect(calls()).toBe(4);
  });

  it("does not store a fetch that was in flight when the cache was cleared", async () => {
    const { cache, load, calls } = setup();
    const pending = cache.get("d", load());
    cache.clear();
    expect(await pending).toBe("v1");
    expect(await cache.get("d", load())).toBe("v2");
    expect(calls()).toBe(2);
  });
});
