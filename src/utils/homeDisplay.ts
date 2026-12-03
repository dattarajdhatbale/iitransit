// ─────────────────────────────────────────────────────────────────────────────
// src/utils/homeDisplay.ts
//
// Home's greeting and the "Leaving soon" board: which rides to show, and keeping the board on the
// device for a while so reopening the app doesn't download it again. Pure, so it is tested without
// Firestore or a browser (storage is passed in).
// ─────────────────────────────────────────────────────────────────────────────

import { fareView, formatRideDay, hasSeatNumbers, placeInfo } from "./rideDisplay";

// ── Greeting ─────────────────────────────────────────────────────────────────

// 04:00–11:59 morning, 12:00–16:59 afternoon, otherwise evening ("Good night" reads as goodbye).
export function greetingFor(hour: number): string {
  if (hour >= 4 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

// "DATTARAJ DHATBALE" → "Dattaraj"; "" → "".
export function firstName(displayName: string | null | undefined): string {
  const first = (displayName ?? "").trim().split(/\s+/)[0] ?? "";
  if (!first) return "";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

// The line under the greeting when you have a ride coming up:
// "Your ride to KUR leaves in 25 min." / "… leaves today at 21:40." / "… leaves tomorrow at 06:10."
// / "… leaves on Sat, 5 Dec at 16:00."
export function nextRideLine(
  ride: { to: string; date: string; time: string; departureSeconds: number },
  nowSeconds: number,
  todayISO: string,
): string {
  const start = `Your ride to ${placeInfo(ride.to).code} leaves`;
  const secondsLeft = ride.departureSeconds - nowSeconds;
  if (secondsLeft < 60) return `${start} in under a minute.`;
  if (secondsLeft <= 60 * 60) return `${start} in ${Math.floor(secondsLeft / 60)} min.`;
  const day = formatRideDay(ride.date, todayISO);
  if (day === "Today" || day === "Tomorrow") return `${start} ${day.toLowerCase()} at ${ride.time}.`;
  return `${start} on ${day} at ${ride.time}.`;
}

// ── Leaving soon ─────────────────────────────────────────────────────────────

// One board row, in a shape that can be saved as JSON (no Firestore Timestamps).
export interface BoardRide {
  id: string;
  from: string;
  to: string;
  date: string;
  time: string;
  departureSeconds: number;
  vehicleType: string;
  totalSeats?: number;
  availableSeats?: number;
  farePerPerson: number | null;
  status: string;
  posterUid: string;
}

// A ride document's data → a board row. Anything missing or of the wrong type is left out or made
// harmless, so one odd old document can't break the board. Null when it has no departure time.
export function boardRideFrom(id: string, data: Record<string, unknown>): BoardRide | null {
  const departure = data.departureAt as { seconds?: unknown } | null | undefined;
  const departureSeconds = typeof departure?.seconds === "number" ? departure.seconds : NaN;
  if (!Number.isFinite(departureSeconds)) return null;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
  const postedBy = data.postedBy as { uid?: unknown } | null | undefined;
  const fare = data.farePerPerson;
  return {
    id,
    from: text(data.from),
    to: text(data.to),
    date: text(data.date),
    time: text(data.time),
    departureSeconds,
    vehicleType: text(data.vehicleType),
    totalSeats: count(data.totalSeats),
    availableSeats: count(data.availableSeats),
    farePerPerson: typeof fare === "number" && Number.isFinite(fare) ? fare : null,
    status: text(data.status),
    posterUid: text(postedBy?.uid),
  };
}

// The board's short vehicle names.
export function boardVehicle(vehicleType: string): string {
  switch (vehicleType) {
    case "auto":
      return "Auto";
    case "cab":
      return "Cab";
    case "car":
      return "Car";
    default:
      return "Other";
  }
}

// The board's EACH column: "₹84", "Free", "Discuss", or "₹250 total" when the seats aren't known.
export function boardFare(fare: number | null, totalSeats?: number): string {
  const each = fareView(fare, totalSeats).each;
  if (each === "Fare: discuss") return "Discuss";
  return each.replace(/ each$/, "");
}

// Active, not yet left, with a free seat, not your own; soonest first.
export function boardRows(rides: BoardRide[], nowSeconds: number, uid: string, max: number): BoardRide[] {
  return rides
    .filter(
      (r) =>
        r.status === "active" &&
        r.departureSeconds >= nowSeconds &&
        r.posterUid !== uid &&
        (!hasSeatNumbers(r) || (r.availableSeats as number) > 0),
    )
    .sort((a, b) => a.departureSeconds - b.departureSeconds)
    .slice(0, Math.max(0, max));
}

export interface SavedBoard {
  savedAt: number; // ms
  rides: BoardRide[];
}

export const BOARD_STORAGE_KEY = "iitransit.leavingSoon.v1";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// The saved board if it is younger than maxAgeMs, else null. Never throws.
export function readSavedBoard(store: Store | null, nowMs: number, maxAgeMs: number): SavedBoard | null {
  try {
    const raw = store?.getItem(BOARD_STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedBoard;
    if (!saved || typeof saved.savedAt !== "number" || !Array.isArray(saved.rides)) return null;
    if (nowMs - saved.savedAt >= maxAgeMs || saved.savedAt > nowMs + 60_000) return null;
    return saved;
  } catch {
    return null;
  }
}

export function saveBoard(store: Store | null, board: SavedBoard): void {
  try {
    store?.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
  } catch {
    // Storage full or blocked (private mode): the board just loads again next time.
  }
}

export function forgetSavedBoard(store: Store | null): void {
  try {
    store?.removeItem(BOARD_STORAGE_KEY);
  } catch {
    // ignore
  }
}

// "Updated just now", "Updated 1 min ago", "Updated 12 min ago"
export function updatedAgo(savedAtMs: number, nowMs: number): string {
  const minutes = Math.floor(Math.max(0, nowMs - savedAtMs) / 60_000);
  if (minutes < 1) return "Updated just now";
  return `Updated ${minutes} min ago`;
}

// "just now", "4 min ago", "2 h ago" (Watched searches: when they were last checked)
export function agoText(thenMs: number, nowMs: number): string {
  const minutes = Math.floor(Math.max(0, nowMs - thenMs) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}
