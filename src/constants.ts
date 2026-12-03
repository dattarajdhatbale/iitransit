// ─────────────────────────────────────────────────────────────────────────────
// src/constants.ts
//
// App-wide constants shared by the pages and components.
// ─────────────────────────────────────────────────────────────────────────────

import { COLLEGE_LOCATIONS, TRANSIT_LOCATIONS } from "./utils/alertUtils";
import type { VehicleType } from "./types";

export const ALLOWED_EMAIL_DOMAIN = "iitbbs.ac.in";
export const SEARCH_PAGE_SIZE = 6;

// Both dropdowns offer all locations so rides can go in either direction.
export const ALL_LOCATIONS = [...COLLEGE_LOCATIONS, ...TRANSIT_LOCATIONS];
// Vehicle label map — keeps display names in one place.
export const VEHICLE_LABELS: Record<VehicleType, string> = {
  cab: "Cab (OLA / Uber / etc.)",
  auto: "Auto-rickshaw",
  car: "Personal Car",
  other: "Other",
};

// ── Home: "Leaving soon" ─────────────────────────────────────────────────────
// The board on Home lists the next rides with a free seat. It asks Firestore for the next
// LEAVING_SOON_FETCH departures (one read each) and keeps them on the device for
// LEAVING_SOON_CACHE_MS, so opening the app again within that time costs nothing.
// Set LEAVING_SOON_ENABLED to false to remove the board (and its reads) entirely.
export const LEAVING_SOON_ENABLED = true;
export const LEAVING_SOON_ROWS = 6;
export const LEAVING_SOON_FETCH = 10;
export const LEAVING_SOON_CACHE_MS = 15 * 60 * 1000;
