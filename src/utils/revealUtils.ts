// Show Contact limits, kept as pure functions so they can be tested without Firestore.
//
// Each student may reveal REVEALS_PER_DAY phone numbers in a rolling 24-hour window that starts
// at their first reveal. The same limit is enforced by firestore.rules (revealQuota); this only
// decides what to write, and lets the app explain a refusal before trying.

export const REVEALS_PER_DAY = 10;
export const REVEAL_WINDOW_MS = 24 * 60 * 60 * 1000;

// Thrown when the student has used today's reveals; resetAtMs is when they can reveal again.
// It lives here, not in db.ts, so the ride card can check for it without loading Firestore.
export class RevealLimitError extends Error {
  readonly resetAtMs: number;
  constructor(resetAtMs: number) {
    super("reveal-limit");
    this.name = "RevealLimitError";
    this.resetAtMs = resetAtMs;
  }
}

// The rules only allow a new window once the old one has fully passed. Starting a new window a
// minute later than the phone thinks it may covers a small clock difference with the server.
const CLOCK_MARGIN_MS = 60 * 1000;

export interface RevealQuota {
  windowStartMs: number;
  count: number;
}

export type QuotaStep =
  | { kind: "start" } // no window yet, or the last one has passed: start a new one at 1
  | { kind: "increment" } // within the window and under the limit: add 1
  | { kind: "blocked"; resetAtMs: number }; // limit reached until resetAtMs

export function nextRevealQuota(
  quota: RevealQuota | null,
  nowMs: number,
  limit = REVEALS_PER_DAY
): QuotaStep {
  if (!quota) return { kind: "start" };
  const windowEndMs = quota.windowStartMs + REVEAL_WINDOW_MS;
  if (nowMs >= windowEndMs + CLOCK_MARGIN_MS) return { kind: "start" };
  if (quota.count < limit) return { kind: "increment" };
  return { kind: "blocked", resetAtMs: windowEndMs + CLOCK_MARGIN_MS };
}

// The id of a student's reveal of one ride, as firestore.rules expects it.
export function revealId(uid: string, rideId: string): string {
  return `${uid}_${rideId}`;
}
