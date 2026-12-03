// ─────────────────────────────────────────────────────────────────────────────
// src/utils/dates.ts
//
// "Now" and today's date, based on server-corrected time. (How dates are shown lives in
// utils/rideDisplay.ts.)
// ─────────────────────────────────────────────────────────────────────────────

import { getTrueTime } from "./timeUtils";

// "Now" comes from getTrueTime(), which corrects the phone's clock using the server's time,
// so a phone with a wrong clock can't post in the past or see departed rides as upcoming.
export function nowSeconds(): number {
  return Math.floor(getTrueTime() / 1000);
}

export function getLocalDateISO() {
  const now = new Date(getTrueTime());
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

export function getLocalTimeHHMM() {
  return new Date(getTrueTime()).toTimeString().slice(0, 5);
}
