// ─────────────────────────────────────────────────────────────────────────────
// src/db.ts
//
// PURPOSE: Every single Firestore read and write lives here.
//          App.tsx calls these functions — it never touches Firestore directly.
//
// WHY THIS SEPARATION?
//   If something goes wrong with the database, you look here, not in App.tsx.
//   Each function has one job and a clear name so you know exactly what failed.
//
// DEBUGGING TIP:
//   Open browser DevTools → Console tab while the app is running.
//   Firestore errors print there with a code like "permission-denied" or
//   "failed-precondition". Common ones:
//     • permission-denied  → your Firestore Security Rules are blocking it.
//                            Go to Firebase Console → Firestore → Rules and
//                            make sure the rules from the setup guide are saved.
//     • requires-index     → click the link in the error — Firebase will create
//                            the composite index automatically in one click.
//     • unavailable        → network issue; user should check their connection.
// ─────────────────────────────────────────────────────────────────────────────

import {
  collection,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  deleteField,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  Timestamp,
  increment,
  writeBatch,
  type DocumentSnapshot,
} from "firebase/firestore";

import { auth, db }       from "./firebase";
import type { Ride, NewRide, UserProfile } from "./types";
export type { Ride, UserProfile } from "./types";
import { buildAlertId, MAX_SEEN_IDS, type RideAlert } from "./utils/alertUtils";
export type { RideAlert } from "./utils/alertUtils";
import { nextRevealQuota, revealId } from "./utils/revealUtils";
import { TtlCache, type CacheOptions } from "./utils/ttlCache";
import { routeCacheKey, type RouteKey } from "./utils/routeQuery";
import {
  boardRideFrom,
  forgetSavedBoard,
  readSavedBoard,
  saveBoard,
  type BoardRide,
  type SavedBoard,
} from "./utils/homeDisplay";
import { getTrueTime } from "./utils/timeUtils";
import { LEAVING_SOON_CACHE_MS, LEAVING_SOON_FETCH } from "./constants";

// The Firestore collection name. All rides live at /rides/{auto-id}
const RIDES_COLLECTION = "rides";
const USERS_COLLECTION = "users";
const ALERTS_COLLECTION = "alerts";
// Contact privacy: a ride's phone number lives in rideContacts/{rideId}, which only its poster,
// or a student with a reveal record for that ride, may read (see firestore.rules).
const RIDE_CONTACTS_COLLECTION = "rideContacts";
const REVEALS_COLLECTION = "reveals";
const REVEAL_QUOTA_COLLECTION = "revealQuota";

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: convert an array of Firestore QueryDocumentSnapshots → Ride[]
//         This is called after every getDocs() so we always get typed objects.
// ─────────────────────────────────────────────────────────────────────────────
function ridesFromSnapshot(snapshot: Awaited<ReturnType<typeof getDocs>>): Ride[] {
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Ride, "id">),
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: build a Firestore Timestamp from separate date and time strings.
//         Used when posting a ride and when querying "is this ride in the future".
// ─────────────────────────────────────────────────────────────────────────────
export function buildDepartureTimestamp(date: string, time: string): Timestamp {
  // date = "YYYY-MM-DD", time = "HH:MM"
  const [year, month, day]    = date.split("-").map(Number);
  const [hours, minutes]      = time.split(":").map(Number);
  // Month is 0-indexed in JavaScript's Date constructor
  return Timestamp.fromDate(new Date(year, month - 1, day, hours, minutes, 0));
}

// ─────────────────────────────────────────────────────────────────────────────
// POST A RIDE
//
// Writes the ride and, in the same batch, its phone number to rideContacts/{rideId}.
// The ride itself carries no number, so searches never download anyone's contact.
// Returns the new ride's id.
//
// Called from: App.tsx → handlePostRide()
// ─────────────────────────────────────────────────────────────────────────────
export async function postRide(ride: NewRide, contact: string): Promise<string> {
  const rideRef = doc(collection(db, RIDES_COLLECTION));
  const batch = writeBatch(db);
  batch.set(rideRef, ride);
  batch.set(doc(db, RIDE_CONTACTS_COLLECTION, rideRef.id), {
    contact,
    posterUid: ride.postedBy.uid,
  });
  await batch.commit();
  forgetCachedRides();
  return rideRef.id;
}

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// GET RIDES BY DATE (used by the Search page)
//
// Fetches rides for a specific date using a single-field equality filter.
// This requires zero manual composite indexes in Firebase Console and minimizes read quota.
//
// Called from: App.tsx → handleSearchRide()
// ─────────────────────────────────────────────────────────────────────────────
export async function getRidesByDate(date: string): Promise<Ride[]> {
  const q = query(
    collection(db, RIDES_COLLECTION),
    where("date", "==", date)
  );
  const snapshot = await getDocs(q);
  return ridesFromSnapshot(snapshot);
}

// ─────────────────────────────────────────────────────────────────────────────
// GET RIDES POSTED BY THE CURRENT USER  (used by My Rides page)
//
// Fetches ALL rides (past + future, active + cancelled) for the logged-in user.
// We sort client-side descending so most-recent posts appear first.
//
// Called from: App.tsx → loadMyRides()
// ─────────────────────────────────────────────────────────────────────────────
export async function getMyRides(uid: string): Promise<Ride[]> {
  // Equality filter only → no composite index needed.
  const q = query(
    collection(db, RIDES_COLLECTION),
    where("postedBy.uid", "==", uid),
  );
  const snapshot = await getDocs(q);
  const rides = ridesFromSnapshot(snapshot);

  // Sort client-side: soonest departure first within future rides,
  // then past rides chronologically.
  // (?. guards a very old ride saved without a departure time, which would otherwise break the list.)
  return rides.sort(
    (a, b) => (b.departureAt?.seconds ?? 0) - (a.departureAt?.seconds ?? 0),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RIDE CACHE
//
// Each Firestore document read counts against the free daily quota, and a date's rides are often
// needed several times in a minute: two searches for the same day, a search and then Watch this
// search, the Watched Searches page and then a search. These keep each list for a minute.
//
//   • The Refresh buttons pass { fresh: true } and always fetch.
//   • Posting, cancelling or changing seats forgets everything, so your own changes show at once.
//   • Other students' new rides can take up to a minute to appear.
// ─────────────────────────────────────────────────────────────────────────────
const RIDE_CACHE_TTL_MS = 60 * 1000;
const ridesByDateCache = new TtlCache<Ride[]>(RIDE_CACHE_TTL_MS);
const myRidesCache = new TtlCache<Ride[]>(RIDE_CACHE_TTL_MS);

// ─────────────────────────────────────────────────────────────────────────────
// RIDES FOR ONE ROUTE
//
// Search and watched searches always have a transit hub at one end, so they ask only for active
// rides that start or end at that hub on that date, not every ride on the date. Equality filters
// alone need no composite index; if Firestore ever asks for one anyway, this falls back to the
// whole date (still correct, only more reads) and says so in the console.
// ─────────────────────────────────────────────────────────────────────────────
async function getRidesForRoute(date: string, route: RouteKey | null): Promise<Ride[]> {
  if (!route) return getRidesByDate(date);
  const q = query(
    collection(db, RIDES_COLLECTION),
    where("date", "==", date),
    where(route.field, "==", route.hub),
    where("status", "==", "active"),
  );
  try {
    const snapshot = await getDocs(q);
    return ridesFromSnapshot(snapshot);
  } catch (err) {
    if ((err as { code?: string })?.code === "failed-precondition") {
      console.warn("[IITransit] The route query needs a Firestore index; searching the whole date instead.", err);
      return getRidesByDate(date);
    }
    throw err;
  }
}

export function getRidesForRouteCached(
  date: string,
  route: RouteKey | null,
  options?: CacheOptions,
): Promise<Ride[]> {
  return ridesByDateCache.get(routeCacheKey(date, route), () => getRidesForRoute(date, route), options);
}

export function getMyRidesCached(uid: string, options?: CacheOptions): Promise<Ride[]> {
  return myRidesCache.get(uid, () => getMyRides(uid), options);
}

export function forgetCachedRides(): void {
  ridesByDateCache.clear();
  myRidesCache.clear();
}

// ─────────────────────────────────────────────────────────────────────────────
// LEAVING SOON (the board on Home)
//
// The next LEAVING_SOON_FETCH departures from now, soonest first: one range filter and an order
// on the same field (departureAt), which Firestore's automatic index serves, so no composite
// index is needed. Home then shows the ones that are active, have a free seat and aren't yours.
//
// The result is kept in this device's storage for LEAVING_SOON_CACHE_MS (by the device's own
// clock, which only has to agree with itself), so reopening the app within that time costs no
// reads. Two calls at once share one request. { fresh: true } skips the saved copy.
// ─────────────────────────────────────────────────────────────────────────────
function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function getLeavingSoon(): Promise<BoardRide[]> {
  const q = query(
    collection(db, RIDES_COLLECTION),
    where("departureAt", ">=", Timestamp.fromMillis(getTrueTime())),
    orderBy("departureAt"),
    limit(LEAVING_SOON_FETCH),
  );
  try {
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => boardRideFrom(d.id, d.data()))
      .filter((r): r is BoardRide => r !== null);
  } catch (err) {
    // Signing out while this was running is expected to fail ("permission-denied"): say nothing then.
    if (auth.currentUser) console.warn("[IITransit] Leaving soon could not load.", err);
    throw err;
  }
}

let leavingSoonInFlight: Promise<SavedBoard> | null = null;
let leavingSoonGeneration = 0; // bumped by forgetLeavingSoon, so a request already running isn't saved

export function getLeavingSoonBoard(options?: CacheOptions): Promise<SavedBoard> {
  if (!options?.fresh) {
    const saved = readSavedBoard(deviceStorage(), Date.now(), LEAVING_SOON_CACHE_MS);
    if (saved) return Promise.resolve(saved);
  }
  if (!leavingSoonInFlight) {
    const generation = leavingSoonGeneration;
    leavingSoonInFlight = getLeavingSoon()
      .then((rides) => {
        const board: SavedBoard = { savedAt: Date.now(), rides };
        if (generation === leavingSoonGeneration) saveBoard(deviceStorage(), board);
        return board;
      })
      .finally(() => {
        leavingSoonInFlight = null;
      });
  }
  return leavingSoonInFlight;
}

// On sign-out, so a shared computer doesn't keep the list.
export function forgetLeavingSoon(): void {
  leavingSoonGeneration += 1;
  forgetSavedBoard(deviceStorage());
}

// ─────────────────────────────────────────────────────────────────────────────
// CANCEL A RIDE  (soft-delete — sets status to "cancelled")
//
// We never hard-delete rides. This way:
//   • The poster can see their cancellation history in My Rides.
//   • If someone accidentally cancels we can undo it (just change status back).
//
// Called from: App.tsx → handleCancelRide()
// ─────────────────────────────────────────────────────────────────────────────
export async function cancelRide(rideId: string): Promise<void> {
  await updateDoc(doc(db, RIDES_COLLECTION, rideId), {
    status: "cancelled",
  });
  forgetCachedRides();
}

export async function updateAvailableSeats(rideId: string, availableSeats: number): Promise<void> {
  const rideRef = doc(db, RIDES_COLLECTION, rideId);
  await updateDoc(rideRef, { availableSeats });
  forgetCachedRides();
}

export async function getSharedRide(rideId: string): Promise<Ride | null> {
  const snap = await getDoc(doc(db, "rides", rideId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Ride, "id">) };
}

// ─────────────────────────────────────────────────────────────────────────────
// SHOW CONTACT
//
// The poster reads their own number directly. Anyone else first records a reveal, in one batch:
//   • reveals/{uid}_{rideId}   who revealed which ride, and when (one per student per ride)
//   • rides/{rideId}           contactClicks + 1 (so it counts each student once)
//   • revealQuota/{uid}        at most REVEALS_PER_DAY reveals in 24 hours
// firestore.rules only lets a student read rideContacts/{rideId} once that reveal exists.
// Revealing the same ride again later costs nothing and doesn't count again.
//
// Throws RevealLimitError when the student has used today's reveals.
// Called from: App.tsx → handleRevealContact()
// ─────────────────────────────────────────────────────────────────────────────
export class RevealLimitError extends Error {
  readonly resetAtMs: number;
  constructor(resetAtMs: number) {
    super("reveal-limit");
    this.name = "RevealLimitError";
    this.resetAtMs = resetAtMs;
  }
}

export async function revealContact(ride: Ride, uid: string, nowMs: number): Promise<string> {
  if (ride.postedBy.uid !== uid) {
    const revealRef = doc(db, REVEALS_COLLECTION, revealId(uid, ride.id));
    const existing = await getDoc(revealRef);
    if (!existing.exists()) {
      const quotaRef = doc(db, REVEAL_QUOTA_COLLECTION, uid);
      const quotaSnap = await getDoc(quotaRef);
      const quotaData = quotaSnap.exists() ? quotaSnap.data() : null;
      const step = nextRevealQuota(
        quotaData
          ? {
              windowStartMs: quotaData.windowStart instanceof Timestamp ? quotaData.windowStart.toMillis() : 0,
              count: Number(quotaData.count ?? 0),
            }
          : null,
        nowMs,
      );
      if (step.kind === "blocked") throw new RevealLimitError(step.resetAtMs);

      const batch = writeBatch(db);
      batch.set(revealRef, {
        uid,
        rideId: ride.id,
        posterUid: ride.postedBy.uid,
        revealedAt: serverTimestamp(),
      });
      batch.update(doc(db, RIDES_COLLECTION, ride.id), { contactClicks: increment(1) });
      if (step.kind === "start") {
        batch.set(quotaRef, { windowStart: serverTimestamp(), count: 1 });
      } else {
        batch.update(quotaRef, { count: increment(1) });
      }
      try {
        await batch.commit();
      } catch (err) {
        // A double tap can record the reveal from the first tap; then this one may simply carry on.
        const again = await getDoc(revealRef);
        if (!again.exists()) throw err;
      }
    }
  }

  const contactSnap = await getDoc(doc(db, RIDE_CONTACTS_COLLECTION, ride.id));
  const contact = contactSnap.exists() ? contactSnap.data()?.contact : undefined;
  if (typeof contact !== "string") throw new Error("contact-missing");
  return contact;
}

// ─────────────────────────────────────────────────────────────────────────────
// USER PROFILE
// ─────────────────────────────────────────────────────────────────────────────
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, USERS_COLLECTION, uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...(typeof data?.contact === "string" ? { contact: data.contact } : {}),
  };
}

export async function saveUserContact(uid: string, contact: string | null): Promise<void> {
  await setDoc(
    doc(db, USERS_COLLECTION, uid),
    {
      contact: contact ?? deleteField(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SEARCH ALERTS
// ─────────────────────────────────────────────────────────────────────────────

function alertFromDoc(docSnap: DocumentSnapshot): RideAlert {
  const data = docSnap.data() ?? {};
  return {
    id: docSnap.id,
    uid: String(data.uid ?? ""),
    date: String(data.date ?? ""),
    from: String(data.from ?? ""),
    to: String(data.to ?? ""),
    createdAt: data.createdAt ?? null,
    seenRideIds: Array.isArray(data.seenRideIds)
      ? data.seenRideIds.filter((x: unknown): x is string => typeof x === "string")
      : [],
    firstMatchSeenAt: data.firstMatchSeenAt ?? null,
  };
}

export async function getUserAlerts(uid: string): Promise<RideAlert[]> {
  const q = query(
    collection(db, ALERTS_COLLECTION),
    where("uid", "==", uid)
  );
  const snapshot = await getDocs(q);
  const alerts = snapshot.docs.map(alertFromDoc);
  alerts.sort((a, b) => {
    const dateCompare = a.date.localeCompare(b.date);
    if (dateCompare !== 0) return dateCompare;
    return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
  });
  return alerts;
}

export async function createRideAlert(
  uid: string,
  date: string,
  from: string,
  to: string
): Promise<RideAlert> {
  const id = buildAlertId(uid, date, from, to);
  const alertRef = doc(db, ALERTS_COLLECTION, id);
  const existing = await getDoc(alertRef);
  if (existing.exists()) {
    return alertFromDoc(existing);
  }
  await setDoc(alertRef, {
    uid,
    date,
    from,
    to,
    createdAt: serverTimestamp(),
    seenRideIds: [],
  });
  return {
    id,
    uid,
    date,
    from,
    to,
    createdAt: null,
    seenRideIds: [],
    firstMatchSeenAt: null,
  };
}

export async function deleteRideAlert(alertId: string): Promise<void> {
  await deleteDoc(doc(db, ALERTS_COLLECTION, alertId));
}

export async function markAlertRidesSeen(
  alertId: string,
  nextSeenRideIds: string[],
  setFirstMatchSeen: boolean
): Promise<void> {
  const capped = Array.from(new Set(nextSeenRideIds)).slice(-MAX_SEEN_IDS);
  const payload: Record<string, unknown> = { seenRideIds: capped };
  if (setFirstMatchSeen) {
    payload.firstMatchSeenAt = serverTimestamp();
  }
  await updateDoc(doc(db, ALERTS_COLLECTION, alertId), payload);
}