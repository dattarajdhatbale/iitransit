import { describe, expect, it } from "vitest";
import { routeCacheKey, routeKeyFor } from "./routeQuery";

const KUR = "Khurda Road Junction Railway Station";
const BBS = "Bhubaneswar Railway Station";

describe("routeKeyFor", () => {
  it("asks for rides going to the hub when the destination is a hub", () => {
    expect(routeKeyFor({ from: "", to: KUR })).toEqual({ field: "to", hub: KUR });
    expect(routeKeyFor({ from: "MHR", to: KUR })).toEqual({ field: "to", hub: KUR });
  });

  it("asks for rides leaving the hub when the start is a hub", () => {
    expect(routeKeyFor({ from: BBS, to: "" })).toEqual({ field: "from", hub: BBS });
    expect(routeKeyFor({ from: BBS, to: "RHR" })).toEqual({ field: "from", hub: BBS });
  });

  it("prefers the destination when both ends are hubs", () => {
    expect(routeKeyFor({ from: BBS, to: KUR })).toEqual({ field: "to", hub: KUR });
  });

  it("falls back to the whole date when neither end is a hub", () => {
    expect(routeKeyFor({ from: "MHR", to: "BHR" })).toBeNull();
    expect(routeKeyFor({ from: "", to: "" })).toBeNull();
  });
});

describe("routeCacheKey", () => {
  it("keeps each date and hub end apart", () => {
    expect(routeCacheKey("2026-12-04", { field: "to", hub: KUR })).toBe(`2026-12-04|to|${KUR}`);
    expect(routeCacheKey("2026-12-04", { field: "from", hub: KUR })).not.toBe(
      routeCacheKey("2026-12-04", { field: "to", hub: KUR }),
    );
    expect(routeCacheKey("2026-12-04", null)).toBe("2026-12-04|all");
  });
});
