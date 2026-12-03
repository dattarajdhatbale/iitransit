// ─────────────────────────────────────────────────────────────────────────────
// src/components/LeavingSoon.tsx
//
// Home's "Leaving soon" board: the next rides with a free seat, from any campus place to any
// station and back. Tapping a row opens that ride on Find a ride (/search?id=…).
//
// Reads: the board asks for the next LEAVING_SOON_FETCH departures and keeps them on this device
// for LEAVING_SOON_CACHE_MS (db.ts → getLeavingSoonBoard), so opening Home again within that time
// costs nothing. It never refetches on a timer; only on opening Home, on returning to the tab, with
// the refresh button (which appears once the list is a minute old), or once when the saved copy's
// rides have all left (so an empty board isn't shown while later rides exist).
//
// Signed out, the board shows only a sign-in prompt and asks for nothing.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { getLeavingSoonBoard } from "../db";
import { useApp } from "../app/AppContext";
import { ALLOWED_EMAIL_DOMAIN, LEAVING_SOON_ROWS } from "../constants";
import { cn } from "../utils/cn";
import { getLocalDateISO, nowSeconds } from "../utils/dates";
import { formatRideDay, hasSeatNumbers, placeInfo } from "../utils/rideDisplay";
import {
  boardFare,
  boardRows,
  boardVehicle,
  updatedAgo,
  type BoardRide,
  type SavedBoard,
} from "../utils/homeDisplay";
import { PlusIcon, RefreshIcon, SignInIcon } from "./ixIcons";

// Shown in place of the rows while the first list loads.
const SKELETON_ROWS = 4;

// A plain click opens the ride in the app; a click with a modifier key (new tab) is left to the browser.
function isPlainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

function BoardRow({ ride, todayISO, onOpen }: { ride: BoardRide; todayISO: string; onOpen: () => void }) {
  const from = placeInfo(ride.from);
  const to = placeInfo(ride.to);
  const day = formatRideDay(ride.date, todayISO);
  const seats = hasSeatNumbers(ride) ? (ride.availableSeats as number) : null;
  const label =
    `${ride.time} ${day.includes(",") ? `on ${day}` : day.toLowerCase()}, ${from.code} to ${to.code}` +
    (seats === null ? "" : `, ${seats} ${seats === 1 ? "seat" : "seats"} free`);
  const href = `/search?id=${encodeURIComponent(ride.id)}`;

  return (
    <li>
      <a
        className="ix-board__row"
        href={href}
        aria-label={label}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          onOpen();
        }}
      >
        <span className="ix-board__when">
          <span className="ix-board__time">{ride.time}</span>
          <span className="ix-board__day">{day}</span>
        </span>
        <span className="ix-board__to">
          <span className={cn("ix-board__code", to.hub && `ix-hub-${to.hub}`)}>{to.code}</span>
          {to.short && <span className="ix-board__name">{to.short}</span>}
        </span>
        <span className={cn("ix-board__from", from.hub && `ix-hub-${from.hub}`)}>{from.code}</span>
        <span className="ix-board__vehicle">{boardVehicle(ride.vehicleType)}</span>
        <span className="ix-board__seats">{seats === null ? "—" : seats}</span>
        <span className="ix-board__each">{boardFare(ride.farePerPerson, ride.totalSeats)}</span>
      </a>
    </li>
  );
}

export function LeavingSoon() {
  const { currentUser, navigate } = useApp();
  const uid = currentUser?.uid ?? null;

  const [board, setBoard] = useState<SavedBoard | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Ticks every 30 seconds, so "Updated N min ago" stays right and departed rides drop off.
  const [nowMs, setNowMs] = useState(() => Date.now());
  const mounted = useRef(true);
  // Whether this visit to Home has already refetched because the saved rides had all left
  // (at most once per visit, so it can never repeat).
  const refetchedEmpty = useRef(false);

  const load = useCallback(async (fresh: boolean) => {
    setLoading(true);
    setFailed(false);
    try {
      const next = await getLeavingSoonBoard({ fresh });
      if (mounted.current) setBoard(next);
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      if (mounted.current) {
        setLoading(false);
        setNowMs(Date.now());
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Load on opening Home (from this device's copy when it is fresh enough), and again when you
  // come back to the tab (same rule, so it only downloads once the copy is too old).
  useEffect(() => {
    if (!uid) return;
    void load(false);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setNowMs(Date.now());
      void load(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    const tick = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(tick);
    };
  }, [uid, load]);

  // The saved copy (up to 15 minutes old) has nothing left to show because its rides have since
  // left: fetch once more, so the board doesn't look empty while later rides exist.
  const emptiedByTime =
    !!board &&
    !!uid &&
    boardRows(board.rides, nowSeconds(), uid, LEAVING_SOON_ROWS).length === 0 &&
    board.rides.some((r) => r.departureSeconds < nowSeconds());
  useEffect(() => {
    if (!emptiedByTime || loading || refetchedEmpty.current) return;
    refetchedEmpty.current = true;
    void load(true);
  }, [emptiedByTime, loading, load]);

  const goTo = (path: string) => (e: MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    navigate(path);
  };

  // ── Signed out: a prompt, and no reads ─────────────────────────────────────
  if (!uid) {
    return (
      <section className="ix-board" aria-labelledby="leaving-soon-title">
        <div className="ix-board__head">
          <h2 id="leaving-soon-title" className="ix-board__title">
            LEAVING SOON
          </h2>
        </div>
        <div className="ix-board__note">
          <p>Sign in with your @{ALLOWED_EMAIL_DOMAIN} account to see rides leaving soon.</p>
          <a className="ix-board__action" href="/auth" onClick={goTo("/auth")}>
            <SignInIcon size={16} />
            Sign in
          </a>
        </div>
      </section>
    );
  }

  const todayISO = getLocalDateISO();
  const rows = board ? boardRows(board.rides, nowSeconds(), uid, LEAVING_SOON_ROWS) : [];
  const canRefresh = !!board && !loading && nowMs - board.savedAt >= 60_000;
  const count = rows.length === 1 ? "Next ride with a seat" : `Next ${rows.length} with seats`;

  const footer = board && (
    <div className="ix-board__foot">
      <span className="ix-board__updated" aria-live="polite">
        {loading ? "Updating…" : failed ? "Couldn't refresh." : updatedAgo(board.savedAt, nowMs)}
        {canRefresh && (
          <button
            type="button"
            className="ix-board__refresh"
            aria-label="Refresh rides leaving soon"
            onClick={() => void load(true)}
          >
            <RefreshIcon size={15} />
          </button>
        )}
      </span>
      <a className="ix-board__all" href="/search" onClick={goTo("/search")}>
        Search all rides <span aria-hidden="true">→</span>
      </a>
    </div>
  );

  return (
    <section className="ix-board" aria-labelledby="leaving-soon-title" aria-busy={loading}>
      <div className="ix-board__head">
        <h2 id="leaving-soon-title" className="ix-board__title">
          LEAVING SOON
        </h2>
        {rows.length > 0 && (
          <span className="ix-board__count">
            <span className="ix-board__dot" aria-hidden="true" />
            {count}
          </span>
        )}
      </div>

      {!board && failed && (
        <div className="ix-board__note">
          <p>Couldn't load rides leaving soon. Check your connection.</p>
          <button type="button" className="ix-board__action" onClick={() => void load(false)}>
            <RefreshIcon size={16} />
            Try again
          </button>
        </div>
      )}

      {!board && !failed && (
        <div className="ix-board__skeleton" aria-label="Loading rides leaving soon">
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}

      {board && rows.length > 0 && (
        <div className="ix-board__table">
          <div className="ix-board__cols" aria-hidden="true">
            <span>WHEN</span>
            <span>TO</span>
            <span>FROM</span>
            <span className="ix-board__vehicle">VEHICLE</span>
            <span className="ix-board__seats">SEATS</span>
            <span className="ix-board__each">EACH</span>
          </div>
          <ul className="ix-board__rows">
            {rows.map((ride) => (
              <BoardRow
                key={ride.id}
                ride={ride}
                todayISO={todayISO}
                onOpen={() =>
                  navigate(`/search?id=${encodeURIComponent(ride.id)}`, { state: { from: "leaving-soon" } })
                }
              />
            ))}
          </ul>
        </div>
      )}

      {board && rows.length === 0 && (
        <div className="ix-board__note">
          <p>Nothing with a free seat is leaving soon yet.</p>
          <a className="ix-board__action" href="/post" onClick={goTo("/post")}>
            <PlusIcon size={16} />
            Post a ride
          </a>
        </div>
      )}

      {footer}
    </section>
  );
}
