import { describe, expect, it } from "vitest";
import { nextRevealQuota, revealId, REVEAL_WINDOW_MS, REVEALS_PER_DAY } from "./revealUtils";

const START = 1_800_000_000_000; // ms
const MINUTE = 60 * 1000;

describe("nextRevealQuota", () => {
  it("starts a window on the first reveal", () => {
    expect(nextRevealQuota(null, START)).toEqual({ kind: "start" });
  });

  it("adds one while under the limit", () => {
    expect(nextRevealQuota({ windowStartMs: START, count: 1 }, START + MINUTE)).toEqual({ kind: "increment" });
    expect(nextRevealQuota({ windowStartMs: START, count: REVEALS_PER_DAY - 1 }, START + MINUTE)).toEqual({
      kind: "increment",
    });
  });

  it("blocks at the limit until a minute after the window ends", () => {
    expect(nextRevealQuota({ windowStartMs: START, count: REVEALS_PER_DAY }, START + MINUTE)).toEqual({
      kind: "blocked",
      resetAtMs: START + REVEAL_WINDOW_MS + MINUTE,
    });
  });

  it("starts a new window once the old one has passed, with a minute's margin", () => {
    const quota = { windowStartMs: START, count: REVEALS_PER_DAY };
    expect(nextRevealQuota(quota, START + REVEAL_WINDOW_MS).kind).toBe("blocked");
    expect(nextRevealQuota(quota, START + REVEAL_WINDOW_MS + MINUTE)).toEqual({ kind: "start" });
  });

  it("does not restart a window that is still running, even under the limit", () => {
    expect(nextRevealQuota({ windowStartMs: START, count: 3 }, START + REVEAL_WINDOW_MS).kind).toBe("increment");
  });

  it("uses a limit of 10 a day", () => {
    expect(REVEALS_PER_DAY).toBe(10);
  });
});

describe("revealId", () => {
  it("puts the student's uid first, as the rules expect", () => {
    expect(revealId("uid123", "ride456")).toBe("uid123_ride456");
  });
});
