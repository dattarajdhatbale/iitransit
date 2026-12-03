// ─────────────────────────────────────────────────────────────────────────────
// src/app/useAppState.tsx
//
// All of the app's state, effects and handlers, moved unchanged from App.tsx. App calls this
// once and shares the result through AppContext, so every page reads the same state.
// ─────────────────────────────────────────────────────────────────────────────

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  type User,
} from "firebase/auth";
import { Timestamp } from "firebase/firestore";
import { auth } from "../firebase";
import {
  postRide,
  getRidesForRouteCached,
  getMyRidesCached,
  cancelRide,
  updateAvailableSeats,
  buildDepartureTimestamp,
  getSharedRide,
  revealContact,
  getUserProfile,
  saveUserContact,
  getUserAlerts,
  createRideAlert,
  deleteRideAlert,
  forgetLeavingSoon,
  type UserProfile,
} from "../db";
import {
  COLLEGE_LOCATIONS,
  TRANSIT_LOCATIONS,
  isSearchResult,
  MAX_ALERTS,
  MAX_SEEN_IDS,
  ALERT_COOLDOWN_MS,
  isRideEligibleForAlert,
  getUnreadRideIds,
  type RideAlert,
} from "../utils/alertUtils";
import { routeCacheKey, routeKeyFor, type RouteKey } from "../utils/routeQuery";
import { syncTimeOffset, getTrueTime } from "../utils/timeUtils";
import type { Ride, VehicleType } from "../types";
import { CONTACT_REGEX, partitionRides, paginate } from "../utils/profileUtils";
import { getInstallPrompt, clearInstallPrompt, subscribeInstallPrompt } from "../installPrompt";
import { markReturningUser } from "../returningUser";
import { ALLOWED_EMAIL_DOMAIN, SEARCH_PAGE_SIZE, ALL_LOCATIONS } from "../constants";
import { nowSeconds, getLocalDateISO, getLocalTimeHHMM } from "../utils/dates";
import { RideCard } from "../components/RideCard";

declare const showToast: any;

const WRONG_ACCOUNT_MESSAGE = `That account isn't an @${ALLOWED_EMAIL_DOMAIN} address. Please sign in with your institute account.`;

// What to tell someone whose Google sign-in didn't finish ("" when there is nothing to say).
function signInErrorMessage(code: string | undefined): string {
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return ""; // they closed the window or tapped twice: not an error
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in window. Allow pop-ups for this site, then try again.";
    case "auth/network-request-failed":
      return "Couldn't reach Google. Check your internet connection and try again.";
    default:
      return "Sign-in didn't finish. Please try again.";
  }
}

export function useAppState() {
  // ── Routing hooks ──────────────────────────────────────────────────────────
  const navigate = useNavigate();
  const location = useLocation();

  // ── Theme ──────────────────────────────────────────────────────────────────
  const [isDark, setIsDark] = useState<boolean>(
    () => localStorage.getItem("theme") !== "light",
  );

  // ── Auth state ─────────────────────────────────────────────────────────────
  // currentUser is null when logged out, a Firebase User object when logged in.
  // We don't read from localStorage for auth — Firebase handles persistence
  // internally. onAuthStateChanged (below) is the single source of truth.
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  // Why the last sign-in didn't work (wrong account, blocked pop-up…), shown on the sign-in page.
  const [authError, setAuthError] = useState("");

  // ── Post Ride form state ───────────────────────────────────────────────────
  const [postMessage, setPostMessage] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [postDate, setPostDate] = useState("");
  const [postTime, setPostTime] = useState("");
  const [postFrom, setPostFrom] = useState("");
  const [postPrefill, setPostPrefill] = useState<{ date: string; from: string; to: string; nonce: number } | null>(null);
  // The ride just posted from this page, for the "Ride posted" card (Share it, see it in your rides).
  const [lastPostedRide, setLastPostedRide] = useState<Ride | null>(null);

  // ── Search state ───────────────────────────────────────────────────────────
  const [searchResults, setSearchResults] = useState<Ride[]>([]);
  const [searchPage, setSearchPage] = useState(1);
  const [searchMessage, setSearchMessage] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchDate, setSearchDate] = useState("");
  const [emptySearch, setEmptySearch] = useState<{ date: string; from: string; to: string } | null>(null);
  const [searchCriteria, setSearchCriteria] = useState<{ date: string; from: string; to: string } | null>(null);
  const [sharedRide, setSharedRide] = useState<Ride | null>(null);
  const [sharedRideError, setSharedRideError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();

  // ── Alerts state ───────────────────────────────────────────────────────────
  const [alerts, setAlerts] = useState<RideAlert[]>([]);
  const [alertMatches, setAlertMatches] = useState<Record<string, Ride[]>>({});
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  const [alertsError, setAlertsError] = useState(false);
  const [creatingAlert, setCreatingAlert] = useState(false);
  const [watchMessage, setWatchMessage] = useState<{ text: string; showLink: boolean } | null>(null);
  const lastAlertCheckRef = useRef<number>(0);
  // When the watched searches were last checked (ms, 0 = not yet), shown on the Watched searches page.
  const [alertsCheckedAt, setAlertsCheckedAt] = useState(0);
  const inFlightUidRef = useRef<string | null>(null);
  const refetchAfterRef = useRef<boolean>(false);

  // ── My Rides state ─────────────────────────────────────────────────────────
  const [myRides, setMyRides] = useState<Ride[]>([]);
  const [myRidesLoading, setMyRidesLoading] = useState(false);
  const [myRidesError, setMyRidesError] = useState("");
  // True once this account's rides have loaded (Home tells "no ride planned" from "still loading").
  const [myRidesLoaded, setMyRidesLoaded] = useState(false);
  const [dismissedNudgeIds, setDismissedNudgeIds] = useState<Set<string>>(
    new Set()
  );

  // ── Profile state ──────────────────────────────────────────────────────────
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileStatus, setProfileStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [historyPage, setHistoryPage] = useState(1);
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [contactStatusMessage, setContactStatusMessage] = useState("");

  // Posting : 
  const isPostingRef = useRef(false);

  const [installPrompt, setInstallPrompt] = useState<any>(() => getInstallPrompt());

  useEffect(() => {
    void syncTimeOffset();
  }, []);

  useEffect(() => subscribeInstallPrompt(setInstallPrompt), []);

  // The browser's install prompt can be shown only once. Whatever the answer, the banner goes;
  // the browser offers a fresh prompt later if the app still isn't installed.
  const handleInstall = async () => {
    if (!installPrompt) return;
    try {
      installPrompt.prompt();
      await installPrompt.userChoice;
    } catch {
      // This prompt was already used or withdrawn.
    } finally {
      clearInstallPrompt();
    }
  };

  const todayISO = getLocalDateISO();
  const minPostTime = postDate === todayISO ? getLocalTimeHHMM() : undefined;

  // ── Alerts data fetcher ─────────────────────────────────────────────────────

  // { fresh: true } skips the one-minute ride cache (the Refresh button on Watched Searches).
  const fetchAlertsData = async (
    uid: string,
    options?: { fresh?: boolean },
  ): Promise<Record<string, Ride[]> | null> => {
    if (inFlightUidRef.current === uid) {
      refetchAfterRef.current = true;
      return null;
    }
    inFlightUidRef.current = uid;
    setAlertsLoading(true);
    setAlertsError(false);
    try {
      const fetchedAlerts = await getUserAlerts(uid);
      if (auth.currentUser?.uid !== uid) return null;

      const today = getLocalDateISO();
      for (const a of fetchedAlerts) {
        if (a.date < today) {
          deleteRideAlert(a.id).catch(() => {});
        }
      }

      const validAlerts = fetchedAlerts.filter((a) => a.date >= today).slice(0, MAX_ALERTS);

      if (validAlerts.length === 0) {
        setAlerts([]);
        setAlertMatches({});
        setAlertsLoaded(true);
        setAlertsError(false);
        lastAlertCheckRef.current = Date.now();
        setAlertsCheckedAt(lastAlertCheckRef.current);
        return {};
      }

      // One request per date and hub end (two watched searches to the same station share it).
      // Matches stay grouped by date; the Watched searches page filters them per search.
      const requests = new Map<string, { date: string; route: RouteKey | null }>();
      for (const a of validAlerts) {
        const route = routeKeyFor(a);
        requests.set(routeCacheKey(a.date, route), { date: a.date, route });
      }
      const fetched = await Promise.all(
        Array.from(requests.values()).map(async ({ date, route }) => ({
          date,
          rides: await getRidesForRouteCached(date, route, options),
        })),
      );
      if (auth.currentUser?.uid !== uid) return null;

      const newMatches: Record<string, Ride[]> = {};
      for (const { date, rides } of fetched) {
        const byId = new Map((newMatches[date] ?? []).map((r) => [r.id, r]));
        for (const r of rides) byId.set(r.id, r);
        newMatches[date] = Array.from(byId.values());
      }

      setAlerts(validAlerts);
      setAlertMatches(newMatches);
      setAlertsLoaded(true);
      setAlertsError(false);
      lastAlertCheckRef.current = Date.now();
      setAlertsCheckedAt(lastAlertCheckRef.current);
      return newMatches;
    } catch {
      if (auth.currentUser?.uid === uid) {
        setAlertsError(true);
      }
      return null;
    } finally {
      if (inFlightUidRef.current === uid) {
        inFlightUidRef.current = null;
        setAlertsLoading(false);
        if (refetchAfterRef.current && auth.currentUser?.uid === uid) {
          refetchAfterRef.current = false;
          void fetchAlertsData(uid);
        }
      }
    }
  };

  // ── Effects ────────────────────────────────────────────────────────────────

  // Dark-mode class on <html>.
  useEffect(() => {
    document.documentElement.classList.toggle("dark-mode", isDark);
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  // Firebase Auth listener — fires on every auth state change.
  // When a user signs in: `user` is a Firebase User object.
  // When they sign out (or the session expires): `user` is null.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const email = (user.email || "").toLowerCase();
        // Double-check domain even here in case someone manually
        // fiddles with the provider config.
        if (!email.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
          // Signing out fires this listener again with no user, which ends the loading state.
          signOut(auth);
          setAuthError(WRONG_ACCOUNT_MESSAGE);
          return;
        }
        markReturningUser();
        setAuthError("");
        setCurrentUser(user);
      } else {
        setCurrentUser(null);
      }
      // Stop the "Waiting…" spinner once we know the auth state.
      setIsAuthenticating(false);
      setAuthLoading(false);
    });

    // Clean up the listener when the component unmounts.
    return unsubscribe;
  }, []);

  const loadUserProfile = async (uid: string) => {
    setProfileStatus("loading");
    try {
      const data = await getUserProfile(uid);
      if (auth.currentUser?.uid !== uid) return;
      setUserProfile(data ?? {});
      setProfileStatus("ready");
    } catch {
      if (auth.currentUser?.uid !== uid) return;
      setProfileStatus("error");
    }
  };

  useEffect(() => {
    setUserProfile(null);
    setMyRides([]);
    setMyRidesError("");
    setMyRidesLoaded(false);
    setDismissedNudgeIds(new Set());
    setHistoryPage(1);
    setContactStatusMessage("");
    setIsSavingContact(false);

    setAlerts([]);
    setAlertMatches({});
    setAlertsLoaded(false);
    setAlertsError(false);
    setAlertsLoading(false);
    setWatchMessage(null);
    lastAlertCheckRef.current = 0;
    setAlertsCheckedAt(0);
    inFlightUidRef.current = null;
    refetchAfterRef.current = false;

    if (currentUser?.uid) {
      loadUserProfile(currentUser.uid);
      void fetchAlertsData(currentUser.uid);
    } else {
      setProfileStatus("idle");
    }
  }, [currentUser?.uid]);

  // Load your rides on Home (your next ride) and on /profile. They are cached for a minute
  // (db.ts), so moving between the two doesn't download them again.
  useEffect(() => {
    if ((location.pathname !== "/profile" && location.pathname !== "/app") || !currentUser) return;
    loadMyRides();
  }, [location.pathname, currentUser]);

  // Check watched searches again on opening /alerts, at most every 15 minutes (the Refresh
  // button there always checks).
  useEffect(() => {
    if (
      location.pathname === "/alerts" &&
      currentUser?.uid &&
      lastAlertCheckRef.current > 0 &&
      Date.now() - lastAlertCheckRef.current > ALERT_COOLDOWN_MS
    ) {
      void fetchAlertsData(currentUser.uid);
    }
  }, [location.pathname, currentUser?.uid]);

  // Refetch alerts on tab visibility change if cooldown passed
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        currentUser?.uid &&
        alerts.length > 0 &&
        Date.now() - lastAlertCheckRef.current > ALERT_COOLDOWN_MS
      ) {
        void fetchAlertsData(currentUser.uid);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [currentUser?.uid, alerts.length]);

  // Search state reset when navigating to /search.
  useEffect(() => {
    if (location.pathname === "/search") {
      setSearchResults([]);
      setSearchMessage("");
      setSearchDate("");
      setSearchPage(1);
      setSearchCriteria(null);
    }
    if (location.pathname !== "/search") {
      setEmptySearch(null);
      setWatchMessage(null);
      setSearchPage(1);
      setSearchCriteria(null);
    }
    if (location.pathname !== "/profile") {
      setContactStatusMessage("");
    }
    if (location.pathname !== "/post") {
      setPostMessage("");
      setLastPostedRide(null);
      setPostPrefill(null);
      setPostDate("");
      setPostTime("");
      setPostFrom("");
    }
  }, [location.pathname]);

  useEffect(() => {
    const rideId = searchParams.get("id");
    if (!rideId) {
      setSharedRide(null);
      // NOTE: Do NOT call setSharedRideError("") here.
      // If an invalid ride clears the query param below, clearing the error
      // here would wipe out the error message before the user can read it.
      return;
    }

    setSharedRideError("");

    (async () => {
      try {
        const ride = await getSharedRide(rideId);

        if (!ride) {
          setSharedRide(null);
          setSharedRideError("This ride could not be found.");
          setSearchParams({}, { replace: true });
          return;
        }

        const isCancelled = ride.status === "cancelled";
        const isDeparted = ride.departureAt.seconds < nowSeconds();

        if (isCancelled || isDeparted) {
          setSharedRide(null);
          setSharedRideError("This ride has left or was cancelled.");
          setSearchParams({}, { replace: true });
          return;
        }

        setSharedRide(ride);
        setSharedRideError("");
      } catch {
        setSharedRide(null);
        setSharedRideError("Could not load this ride. Please check your connection.");
      }
    })();
  }, [searchParams]);

  // ── Auth handlers ──────────────────────────────────────────────────────────

  // Google sign-in using Firebase Auth.
  // Firebase pops up the Google account picker, handles the OAuth flow,
  // and calls our onAuthStateChanged listener above with the resulting user.
  // We do NOT need a manual GOOGLE_CLIENT_ID here — Firebase manages that.
  const handleAuth = async () => {
    if (isAuthenticating) return;
    setAuthError("");
    setIsAuthenticating(true);
    const provider = new GoogleAuthProvider();
    // hd="iitbbs.ac.in" is a *hint* to Google to show iitbbs accounts first.
    // The hard enforcement happens in onAuthStateChanged above.
    // prompt: "select_account" always shows Google's account chooser, so someone who picked a
    // personal account by mistake can pick their institute account next time.
    provider.setCustomParameters({ hd: ALLOWED_EMAIL_DOMAIN, prompt: "select_account" });

    try {
      const result = await signInWithPopup(auth, provider);
      // A non-institute account: onAuthStateChanged signs it out and sets the message. Stay on the
      // sign-in page so the message can be read.
      if (!(result.user.email || "").toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
        setAuthError(WRONG_ACCOUNT_MESSAGE);
        setIsAuthenticating(false);
        return;
      }
      // onAuthStateChanged fires and setCurrentUser is called there.
      const fromLocation = (location.state as { from?: { pathname: string; search?: string } })?.from;
      const from = fromLocation ? `${fromLocation.pathname}${fromLocation.search || ""}` : "/app";
      navigate(from, { replace: true });
    } catch (error: unknown) {
      const code = (error as { code?: string }).code;
      setAuthError(signInErrorMessage(code));
      setIsAuthenticating(false);
    }
  };

  const handleLogout = async () => {
    navigate("/app");
    await signOut(auth);
    // onAuthStateChanged fires and sets currentUser to null.
    // Forget the Leaving soon board only now: forgetting it first made Home, which opens while
    // sign-out is still running, ask Firestore for the board just as the sign-in ended.
    forgetLeavingSoon();
  };

  // ── Post Ride handler ──────────────────────────────────────────────────────

  const handlePostRide = async (event: FormEvent<HTMLFormElement>) => {
    if (isPostingRef.current) return;
    isPostingRef.current = true;

    event.preventDefault();
    if (!currentUser) {
      isPostingRef.current = false; // Cleanup if returning early
      return;
    }

    //preventing the NULL error
    const form = event.currentTarget;
    const fd = new FormData(form);

    const fromVal = String(fd.get("from") || "").trim();
    const toVal = String(fd.get("to") || "").trim();
    const dateVal = String(fd.get("date") || "").trim();
    const timeVal = String(fd.get("time") || "").trim();
    const vehicleVal = String(fd.get("vehicleType") || "cab") as VehicleType;
    const fareStr = String(fd.get("farePerPerson") || "").trim();
    const contactVal = String(fd.get("contact") || "").trim();
    const saveContactVal = fd.get("saveContact") === "on";
    const notesVal = String(fd.get("notes") || "").trim();
    const totalSeatsVal = parseInt(String(fd.get("totalSeats") || "0"), 10);
    const availableSeatsVal = parseInt(String(fd.get("availableSeats") || "0"), 10);

    if (isNaN(totalSeatsVal) || totalSeatsVal <= 0) {
      setPostMessage("Total seats must be a valid positive number.");
      isPostingRef.current = false;
      return;
    }
    if (isNaN(availableSeatsVal) || availableSeatsVal < 0 || availableSeatsVal > totalSeatsVal) {
      setPostMessage("Available seats cannot exceed total seats.");
      isPostingRef.current = false;
      return;
    }

    // Validate departure is in the future
    const now = getLocalDateISO();
    const nowTime = getLocalTimeHHMM();
    if (
      dateVal < now ||
      (dateVal === now && timeVal < nowTime)
    ) {
      alert("You cannot post a ride in the past.");
      isPostingRef.current = false;
      return;
    }

    if (fromVal === toVal) {
      alert("From and To locations cannot be the same.");
      isPostingRef.current = false;
      return;
    }

    setIsPosting(true);
    setPostMessage("");
    setLastPostedRide(null);

    try {
      const departureAt = buildDepartureTimestamp(dateVal, timeVal);
      const newRide = {
        postedBy: {
          uid: currentUser.uid,
          email: currentUser.email || "",
          name: currentUser.displayName || "",
        },
        from: fromVal,
        to: toVal,
        date: dateVal,
        time: timeVal,
        departureAt,
        vehicleType: vehicleVal,
        totalSeats: totalSeatsVal,
        availableSeats: availableSeatsVal,
        farePerPerson: fareStr !== "" ? Number(fareStr) : null,
        notes: notesVal,
        status: "active" as const,
        createdAt: Timestamp.now(),
      };
      const rideId = await postRide(newRide, contactVal);
      setLastPostedRide({ id: rideId, ...newRide });

      if (saveContactVal && profileStatus === "ready" && !userProfile?.contact && CONTACT_REGEX.test(contactVal)) {
        const uid = currentUser.uid;
        saveUserContact(uid, contactVal)
          .then(() => {
            if (auth.currentUser?.uid === uid) {
              setUserProfile((prev) => ({ ...(prev ?? {}), contact: contactVal }));
            }
          })
          .catch(() => {});
      }

      // 3. UI CLEANUP (Safe to run because form is safely stored)
      setPostMessage("Ride posted! Others can now find and contact you.");
      setPostPrefill(null);
      setPostDate("");
      setPostTime("");
      setPostFrom("");
      form.reset();
      setTimeout(() => setPostMessage(""), 10000);
    } catch {
      setPostMessage("Failed to post ride. Please check your connection and try again.");
    } finally {
      // 4. GUARANTEED STATE RESET
      isPostingRef.current = false;
      setIsPosting(false);
    }
  };

  // ── Search handler ─────────────────────────────────────────────────────────

  const handleSearchRide = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEmptySearch(null);
    setSearchCriteria(null);
    setWatchMessage(null);
    setSearchPage(1);
    setSharedRideError("");
    const fd = new FormData(event.currentTarget);

    const from = String(fd.get("from") || "").trim();
    const to = String(fd.get("to") || "").trim();
    const date = String(fd.get("date") || "").trim();

    if (date && date < getLocalDateISO()) {
      setSearchMessage("You cannot search rides for past dates.");
      setSearchResults([]);
      return;
    }

    if (!date) {
      setSearchMessage("Please select a date to search rides.");
      setSearchResults([]);
      return;
    }

    const transitSet = new Set(TRANSIT_LOCATIONS as readonly string[]);
    if (!transitSet.has(from) && !transitSet.has(to)) {
      setSearchMessage("Please select at least one transit hub : railway station, airport, or bus terminal.");
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    setSearchMessage("");
    setSearchResults([]);

    try {
      const ridesOnDate = await getRidesForRouteCached(date, routeKeyFor({ from, to }));
      const now = nowSeconds();

      // Active, not yet departed, with a free seat, on the searched route (same rule as alerts).
      const matches = ridesOnDate
        .filter((r) => isSearchResult(r, { from, to }, now))
        .sort((a, b) => a.departureAt.seconds - b.departureAt.seconds); // In-memory sort by departure time

      setSearchResults(matches);
      setSearchCriteria({ date, from, to });
      if (matches.length === 0) {
        setEmptySearch({ date, from, to });
      }
      setSearchMessage(
        matches.length === 0
          ? "No rides found"
          : `Found ${matches.length} ride${matches.length > 1 ? "s" : ""}.`,
      );
    } catch {
      setEmptySearch(null);
      setSearchMessage("Could not fetch rides. Please check your connection.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleEmptySearchPost = () => {
    if (!emptySearch) return;

    const validDate =
      emptySearch.date && emptySearch.date >= getLocalDateISO()
        ? emptySearch.date
        : "";

    const validFrom =
      (COLLEGE_LOCATIONS as readonly string[]).includes(emptySearch.from) ||
      (TRANSIT_LOCATIONS as readonly string[]).includes(emptySearch.from)
        ? emptySearch.from
        : "";

    const availableToOptions: readonly string[] = (
      COLLEGE_LOCATIONS as readonly string[]
    ).includes(validFrom)
      ? TRANSIT_LOCATIONS
      : validFrom !== ""
        ? COLLEGE_LOCATIONS
        : ALL_LOCATIONS;

    const validTo = availableToOptions.includes(emptySearch.to)
      ? emptySearch.to
      : "";

    setPostPrefill({
      date: validDate,
      from: validFrom,
      to: validTo,
      nonce: Date.now(),
    });
    setPostDate(validDate);
    setPostFrom(validFrom);
    navigate("/post");
  };

  const handleWatchSearch = async () => {
    const uid = currentUser?.uid;
    const target = searchCriteria ?? emptySearch;
    if (!uid || !target || creatingAlert) return;
    setCreatingAlert(true);
    setWatchMessage(null);
    try {
      const created = await createRideAlert(uid, target.date, target.from, target.to);
      setAlerts((prev) =>
        prev.some((a) => a.id === created.id) ? prev : [...prev, created].slice(0, MAX_ALERTS)
      );
      const freshMatches = await fetchAlertsData(uid);
      const dateRides = (freshMatches ? freshMatches[created.date] : alertMatches[created.date]) || [];
      const hasEligible = dateRides.some((r) =>
        isRideEligibleForAlert(r, created, uid, nowSeconds())
      );
      if (hasEligible) {
        setWatchMessage({ text: "A matching ride was just posted.", showLink: true });
      } else {
        setWatchMessage({
          text: "Watching. New matches will show up here the next time you open IITransit.",
          showLink: false,
        });
      }
    } catch {
      setWatchMessage({ text: "Could not save. Please try again.", showLink: false });
    } finally {
      setCreatingAlert(false);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    await deleteRideAlert(alertId);
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  };

  const handleAlertSeen = (alertId: string, newlySeenIds: string[]) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              seenRideIds: Array.from(new Set([...a.seenRideIds, ...newlySeenIds])).slice(-MAX_SEEN_IDS),
              firstMatchSeenAt: a.firstMatchSeenAt ?? Timestamp.now(),
            }
          : a
      )
    );
  };

  const unreadAlertCount = useMemo(() => {
    const uid = currentUser?.uid;
    if (!uid) return 0;
    const nowSec = nowSeconds();
    let count = 0;
    for (const alert of alerts) {
      const eligibleRides = (alertMatches[alert.date] || []).filter((r) =>
        isRideEligibleForAlert(r, alert, uid, nowSec)
      );
      if (getUnreadRideIds(eligibleRides, alert).length > 0) {
        count++;
      }
    }
    return count;
  }, [currentUser?.uid, alerts, alertMatches]);

  // ── My Rides handlers ──────────────────────────────────────────────────────

  // { fresh: true } skips the one-minute ride cache (the Refresh button on the profile).
  const loadMyRides = async (options?: { fresh?: boolean }) => {
    if (!currentUser) return;
    const uid = currentUser.uid;
    setMyRidesLoading(true);
    setMyRidesError("");
    try {
      const rides = await getMyRidesCached(uid, options);
      if (auth.currentUser?.uid !== uid) return; // signed out or switched account meanwhile
      setMyRides(rides);
      setMyRidesLoaded(true);
    } catch {
      if (auth.currentUser?.uid !== uid) return;
      setMyRidesError("Could not load your rides. Please check your connection.");
    } finally {
      setMyRidesLoading(false);
    }
  };

  const handleCancelRide = async (rideId: string) => {
    if (!confirm("Cancel this ride? Others won't see it anymore.")) return;
    try {
      await cancelRide(rideId);
      // Update local state immediately — no need to re-fetch.
      setMyRides((prev) =>
        prev.map((r) => (r.id === rideId ? { ...r, status: "cancelled" } : r)),
      );
    } catch {
      alert("Could not cancel. Please try again.");
    }
  };

  const handleUpdateSeats = async (rideId: string, newSeats: number) => {
    try {
      await updateAvailableSeats(rideId, newSeats);
      setMyRides((prev) =>
        prev.map((r) => (r.id === rideId ? { ...r, availableSeats: newSeats } : r)),
      );
    } catch {
      alert("Could not update seats. Please try again.");
    }
  };

  const handleShareRide = async (ride: Ride) => {
    const shareUrl = `${window.location.origin}/search?id=${ride.id}`;
    const title = "IITransit — Ride Share";
    const text = `Ride from ${ride.from} → ${ride.to} on ${ride.date}. Seats available.`;

    try {
      if (navigator.share) {
        await navigator.share({ title, text, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${text} ${shareUrl}`);
        if (typeof showToast === "function") {
          showToast("Link copied to clipboard!", "success");
        } else {
          alert("Link copied to clipboard!");
        }
      }
    } catch (err) {
      const code = (err as { name?: string }).name;
      if (code !== "AbortError") {
        if (typeof showToast === "function") {
          showToast("Could not share. Try copying the link manually.", "error");
        } else {
          alert("Could not share. Try copying the link manually.");
        }
      }
    }
  };

  // Show Contact: records a reveal (once per student per ride, at most REVEALS_PER_DAY a day)
  // and returns the number. The poster gets their own number without a reveal.
  const handleRevealContact = async (ride: Ride): Promise<string> => {
    if (!currentUser) throw new Error("signed-out");
    return revealContact(ride, currentUser.uid, getTrueTime());
  };

  const { nextRide, upcoming, history } = useMemo(
    () => partitionRides(myRides, nowSeconds()),
    [myRides]
  );

  const { pageItems: historyPageItems, page: currentHistoryPage, totalPages: historyTotalPages } = useMemo(
    () => paginate(history, historyPage),
    [history, historyPage]
  );

  useEffect(() => {
    if (historyPage > historyTotalPages) {
      setHistoryPage(Math.max(1, historyTotalPages));
    }
  }, [historyPage, historyTotalPages]);

  const totalSearchPages = Math.max(1, Math.ceil(searchResults.length / SEARCH_PAGE_SIZE));
  const safeSearchPage = Math.min(searchPage, totalSearchPages);
  const paginatedSearchResults = useMemo(
    () =>
      searchResults.slice(
        (safeSearchPage - 1) * SEARCH_PAGE_SIZE,
        safeSearchPage * SEARCH_PAGE_SIZE
      ),
    [searchResults, safeSearchPage]
  );

  const handleSaveContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || profileStatus !== "ready" || isSavingContact) return;
    const uid = currentUser.uid;
    const fd = new FormData(event.currentTarget);
    const value = String(fd.get("contact") || "").trim();

    if (!CONTACT_REGEX.test(value)) {
      setContactStatusMessage("Could not save. Please try again.");
      return;
    }

    setIsSavingContact(true);
    setContactStatusMessage("");
    try {
      await saveUserContact(uid, value);
      if (auth.currentUser?.uid === uid) {
        setUserProfile((prev) => ({ ...(prev ?? {}), contact: value }));
        setContactStatusMessage("Number saved.");
      }
    } catch {
      setContactStatusMessage("Could not save. Please try again.");
    } finally {
      setIsSavingContact(false);
    }
  };

  const handleRemoveContact = async () => {
    if (!currentUser || profileStatus !== "ready" || isSavingContact) return;
    const uid = currentUser.uid;
    setIsSavingContact(true);
    setContactStatusMessage("");
    try {
      await saveUserContact(uid, null);
      if (auth.currentUser?.uid === uid) {
        setUserProfile((prev) => {
          if (!prev) return null;
          const next = { ...prev };
          delete next.contact;
          return next;
        });
        setContactStatusMessage("Number removed.");
      }
    } catch {
      setContactStatusMessage("Could not save. Please try again.");
    } finally {
      setIsSavingContact(false);
    }
  };

  // One of your upcoming rides on Profile. The ticket also says how many students have viewed
  // your number, until you hide that note.
  const renderUpcomingRide = (ride: Ride) => (
    <RideCard
      key={ride.id}
      ride={ride}
      dark={isDark}
      showActions
      onCancel={handleCancelRide}
      onUpdateSeats={handleUpdateSeats}
      onShare={handleShareRide}
      onRevealContact={handleRevealContact}
      viewCount={dismissedNudgeIds.has(ride.id) ? 0 : ride.contactClicks ?? 0}
      onDismissViews={(id) => setDismissedNudgeIds((prev) => new Set(prev).add(id))}
    />
  );

  // ── Shared style tokens ────────────────────────────────────────────────────
  const cardBg = isDark ? "bg-[#121A2E] border border-[rgba(255,255,255,0.06)] shadow-[0_8px_32px_rgba(0,0,0,0.5)]" : "bg-[#f7f4fb]/95 shadow-[#8f75a9]/25";
  const heading = isDark ? "text-[#F8FAFC]" : "text-slate-900";
  const btnMain = isDark ? "bg-[#7C3AED] text-white hover:bg-[#8B5CF6]" : "bg-[#aa82bc] text-white hover:bg-[#9d74b2]";
  const btnCyan = isDark ? "bg-[#2563EB] text-white hover:bg-[#3B82F6]" : "bg-[#a8deef] text-[#1f3145] hover:bg-[#96d5ea]";
  const muted = isDark ? "text-[#CBD5E1]" : "text-[#5f6170]";

  return {
    navigate,
    isDark,
    setIsDark,
    currentUser,
    isAuthenticating,
    authLoading,
    authError,
    postMessage,
    isPosting,
    postDate,
    setPostDate,
    postTime,
    setPostTime,
    postFrom,
    setPostFrom,
    postPrefill,
    lastPostedRide,
    setLastPostedRide,
    searchResults,
    setSearchPage,
    searchMessage,
    isSearching,
    searchDate,
    setSearchDate,
    emptySearch,
    searchCriteria,
    sharedRide,
    sharedRideError,
    alerts,
    alertMatches,
    alertsLoading,
    alertsLoaded,
    alertsError,
    alertsCheckedAt,
    creatingAlert,
    watchMessage,
    myRides,
    myRidesLoading,
    myRidesError,
    myRidesLoaded,
    userProfile,
    profileStatus,
    setHistoryPage,
    isSavingContact,
    contactStatusMessage,
    installPrompt,
    handleInstall,
    todayISO,
    minPostTime,
    fetchAlertsData,
    loadUserProfile,
    handleAuth,
    handleLogout,
    handlePostRide,
    handleSearchRide,
    handleEmptySearchPost,
    handleWatchSearch,
    handleDeleteAlert,
    handleAlertSeen,
    unreadAlertCount,
    loadMyRides,
    handleCancelRide,
    handleUpdateSeats,
    handleShareRide,
    handleRevealContact,
    nextRide,
    history,
    upcoming,
    historyPageItems,
    currentHistoryPage,
    historyTotalPages,
    totalSearchPages,
    safeSearchPage,
    paginatedSearchResults,
    handleSaveContact,
    handleRemoveContact,
    renderUpcomingRide,
    cardBg,
    heading,
    btnMain,
    btnCyan,
    muted,
  };
}

export type AppState = ReturnType<typeof useAppState>;
