// ─────────────────────────────────────────────────────────────────────────────
// src/utils/rideDisplay.ts
//
// How a ride is shown: station codes, status, seats, fare split and dates. Pure functions, so
// every screen shows a ride the same way and the rules are tested without Firestore or React.
// ─────────────────────────────────────────────────────────────────────────────

import { COLLEGE_LOCATIONS } from "./alertUtils";

export type HubKey = "bbs" | "kur" | "bbi" | "isbt";

export interface PlaceInfo {
  code: string; // what the board shows: "KUR", "MHR", "Main Gate"
  short: string; // the line under a big code: "Khurda Road Jn", "Campus"
  kind: "hub" | "campus" | "other";
  hub?: HubKey; // which colour a hub uses (CSS class ix-hub-<hub>)
  icon?: "train" | "plane" | "bus";
}

const HUBS: Record<string, PlaceInfo> = {
  "Bhubaneswar Railway Station": { code: "BBS", short: "Bhubaneswar Stn", kind: "hub", hub: "bbs", icon: "train" },
  "Khurda Road Junction Railway Station": { code: "KUR", short: "Khurda Road Jn", kind: "hub", hub: "kur", icon: "train" },
  "Biju Patnaik International Airport": { code: "BBI", short: "Biju Patnaik Airport", kind: "hub", hub: "bbi", icon: "plane" },
  "Baramunda ISBT (BSABT)": { code: "ISBT", short: "Baramunda ISBT", kind: "hub", hub: "isbt", icon: "bus" },
};

const CAMPUS = new Set<string>(COLLEGE_LOCATIONS);

export function placeInfo(location: string): PlaceInfo {
  const hub = HUBS[location];
  if (hub) return hub;
  if (CAMPUS.has(location)) return { code: location, short: "Campus", kind: "campus" };
  // A place the app no longer offers (very old rides): show it as written.
  return { code: location || "?", short: "", kind: "other" };
}

// ── Status ───────────────────────────────────────────────────────────────────

export type RideState = "available" | "full" | "departed" | "cancelled";

export interface SeatFacts {
  status: string;
  departureSeconds: number;
  totalSeats?: number;
  availableSeats?: number;
}

export function rideState(ride: SeatFacts, nowSeconds: number): RideState {
  if (ride.status === "cancelled") return "cancelled";
  if (ride.departureSeconds < nowSeconds) return "departed";
  if (hasSeatNumbers(ride) && (ride.availableSeats as number) <= 0) return "full";
  return "available";
}

export const STATE_LABEL: Record<RideState, string> = {
  available: "Available",
  full: "Full",
  departed: "Departed",
  cancelled: "Cancelled",
};

// The earliest test rides were saved without seat numbers.
export function hasSeatNumbers(ride: Pick<SeatFacts, "totalSeats" | "availableSeats">): boolean {
  return (
    typeof ride.totalSeats === "number" &&
    typeof ride.availableSeats === "number" &&
    Number.isFinite(ride.totalSeats) &&
    Number.isFinite(ride.availableSeats) &&
    ride.totalSeats > 0
  );
}

export interface SeatView {
  text: string; // "2 of 3 seats available"
  taken: number;
  total: number;
  percentTaken: number; // 0–100, for the bar
  aria: string; // "1 of 3 seats taken"
  known: boolean;
}

export function seatView(ride: Pick<SeatFacts, "totalSeats" | "availableSeats">): SeatView {
  if (!hasSeatNumbers(ride)) {
    return { text: "Seats: ask the poster", taken: 0, total: 0, percentTaken: 0, aria: "", known: false };
  }
  const total = ride.totalSeats as number;
  const free = Math.min(Math.max(ride.availableSeats as number, 0), total);
  const taken = total - free;
  const text =
    free === 0
      ? `Full · ${total} ${total === 1 ? "seat" : "seats"}`
      : `${free} of ${total} ${total === 1 ? "seat" : "seats"} available`;
  return {
    text,
    taken,
    total,
    percentTaken: Math.round((taken / total) * 100),
    aria: `${taken} of ${total} ${total === 1 ? "seat" : "seats"} taken`,
    known: true,
  };
}

// ── Fare ─────────────────────────────────────────────────────────────────────
// The ride stores the TOTAL fare (the field is called farePerPerson for historical reasons);
// "each" splits it across every seat in the vehicle, rounded up to the next rupee.

export interface FareView {
  total: string; // "₹250 total · " (with the separator), or "" when there is no total to show
  each: string; // "₹84 each", "Free", "₹250 total" or "Fare: discuss"
}

export function fareView(fare: number | null | undefined, totalSeats?: number): FareView {
  if (fare === null || fare === undefined || !Number.isFinite(fare) || fare < 0) {
    return { total: "", each: "Fare: discuss" };
  }
  if (fare === 0) return { total: "", each: "Free" };
  const rupees = Math.round(fare);
  if (typeof totalSeats !== "number" || !Number.isFinite(totalSeats) || totalSeats <= 1) {
    return { total: "", each: `₹${rupees} total` };
  }
  return { total: `₹${rupees} total · `, each: `₹${Math.ceil(rupees / totalSeats)} each` };
}

// ── Dates (Indian order: weekday, date, month, year) ─────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseISODate(iso: string): { y: number; m: number; d: number; weekday: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return { y, m, d, weekday: date.getUTCDay() };
}

// "Thu, 3 Dec 2026"
export function formatFullDate(iso: string): string {
  const p = parseISODate(iso);
  if (!p) return iso;
  return `${WEEKDAYS[p.weekday]}, ${p.d} ${MONTHS[p.m - 1]} ${p.y}`;
}

// "Thu, 3 Dec", with the year added when it isn't the current one
export function formatShortDate(iso: string, todayISO?: string): string {
  const p = parseISODate(iso);
  if (!p) return iso;
  const base = `${WEEKDAYS[p.weekday]}, ${p.d} ${MONTHS[p.m - 1]}`;
  const today = todayISO ? parseISODate(todayISO) : null;
  return today && today.y !== p.y ? `${base} ${p.y}` : base;
}

function addDays(iso: string, days: number): string {
  const p = parseISODate(iso);
  if (!p) return iso;
  const date = new Date(Date.UTC(p.y, p.m - 1, p.d + days));
  return date.toISOString().slice(0, 10);
}

// "Today", "Tomorrow", or "Fri, 4 Dec"
export function formatRideDay(iso: string, todayISO: string): string {
  if (iso === todayISO) return "Today";
  if (iso === addDays(todayISO, 1)) return "Tomorrow";
  return formatShortDate(iso, todayISO);
}

// 24-hour "HH:MM" for a moment in milliseconds, on this device's clock.
export function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ── Contact ──────────────────────────────────────────────────────────────────

// "98765 43210" for a 10-digit number; anything else as written.
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : raw;
}

export function whatsAppLink(
  contact: string,
  ride: { from: string; to: string; date: string; time: string },
): string {
  const digits = contact.replace(/\D/g, "");
  const number = digits.length === 10 ? `91${digits}` : digits;
  const message =
    `Hi, I saw your ride on IITransit from ${ride.from} to ${ride.to} on ` +
    `${formatShortDate(ride.date)} at ${ride.time}. Is it still available?`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function posterName(poster: { name?: string; email?: string }): string {
  const name = (poster.name ?? "").trim();
  if (name) return name;
  const email = (poster.email ?? "").trim();
  return email ? email.split("@")[0] : "a student";
}

// ── Sharing ──────────────────────────────────────────────────────────────────

// What happened when someone tapped Share: the phone's share sheet opened ("shared"), the link was
// copied ("copied"), they closed the share sheet ("cancelled"), or neither worked ("failed").
export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

// The link that opens a ride on Find a ride: "https://iitransit.vercel.app/search?id=abc123"
export function rideLink(origin: string, rideId: string): string {
  return `${origin}/search?id=${encodeURIComponent(rideId)}`;
}

// The message shared with a ride's link: "IITransit ride: MHR → KUR, Fri, 4 Dec at 22:30."
// (The year is added when the ride is in another year than todayISO.)
export function shareText(ride: { from: string; to: string; date: string; time: string }, todayISO?: string): string {
  const from = placeInfo(ride.from).code;
  const to = placeInfo(ride.to).code;
  return `IITransit ride: ${from} → ${to}, ${formatShortDate(ride.date, todayISO)} at ${ride.time}.`;
}
