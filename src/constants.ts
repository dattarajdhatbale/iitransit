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
