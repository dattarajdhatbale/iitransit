// ─────────────────────────────────────────────────────────────────────────────
// src/utils/routeQuery.ts
//
// Which rides to ask Firestore for. Every search (and watched search) has at least one transit
// hub at one end, so instead of downloading every ride on the date we ask only for rides that
// start or end at that hub. Each downloaded ride is one billed read, so this matters on busy days.
// ─────────────────────────────────────────────────────────────────────────────

import { TRANSIT_LOCATIONS } from "./alertUtils";

export interface RouteKey {
  field: "from" | "to"; // the end of the ride that is the hub
  hub: string; // the hub's full name, as stored on rides
}

const HUBS = new Set<string>(TRANSIT_LOCATIONS);

// The hub end of a search, or null when neither end is a hub (then the whole date is fetched).
// When both ends are hubs, the destination is used.
export function routeKeyFor(criteria: { from: string; to: string }): RouteKey | null {
  if (HUBS.has(criteria.to)) return { field: "to", hub: criteria.to };
  if (HUBS.has(criteria.from)) return { field: "from", hub: criteria.from };
  return null;
}

// One cache entry per date and hub end, e.g. "2026-12-04|to|Khurda Road Junction Railway Station".
export function routeCacheKey(date: string, route: RouteKey | null): string {
  return route ? `${date}|${route.field}|${route.hub}` : `${date}|all`;
}
