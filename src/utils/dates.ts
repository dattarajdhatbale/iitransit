// ─────────────────────────────────────────────────────────────────────────────
// src/utils/dates.ts
//
// "Now", today's date and display formats for rides, all based on server-corrected time.
// ─────────────────────────────────────────────────────────────────────────────

import type { Timestamp } from "firebase/firestore";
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

// Format a Firestore Timestamp into a readable string like "15 Jun · 08:30".
export function formatDeparture(ts: Timestamp): string {
  const d = ts.toDate();
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) +
    " · " +
    d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function formatShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}
