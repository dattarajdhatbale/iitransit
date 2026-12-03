// ─────────────────────────────────────────────────────────────────────────────
// src/pages/AlertsPage.tsx
//
// Watched searches: each search you watch, with the rides that match it now. Rides you haven't
// seen before carry a NEW badge, and opening this page marks them seen (which clears the bell on
// Home). Searches for past dates are removed automatically when the app checks.
// State and handlers come from useApp() (src/app/useAppState.tsx). The app checks your watched
// searches when it opens, and again here or on returning to the tab at most every 15 minutes;
// the Refresh button always checks.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { markAlertRidesSeen } from "../db";
import { getUnreadRideIds, isRideEligibleForAlert, MAX_ALERTS, type RideAlert } from "../utils/alertUtils";
import { formatFullDate, placeInfo } from "../utils/rideDisplay";
import { nowSeconds } from "../utils/dates";
import { agoText } from "../utils/homeDisplay";
import { cn } from "../utils/cn";
import { TopBar } from "../components/TopBar";
import { PageHeader } from "../components/PageHeader";
import { Footer } from "../components/Footer";
import { RideCard } from "../components/RideCard";
import { ArrowIcon, BellIcon, RefreshIcon, SearchIcon, TrashIcon } from "../components/ixIcons";
import { useApp } from "../app/AppContext";

// One end of a watched search: "" means anywhere on campus.
function End({ place }: { place: string }) {
  if (!place) return <span className="ix-code">Campus</span>;
  const info = placeInfo(place);
  return <span className={cn("ix-code", info.hub && `ix-hub-${info.hub}`)}>{info.code}</span>;
}

export function AlertsPage() {
  const {
    navigate,
    isDark,
    currentUser,
    alerts,
    alertMatches,
    alertsLoading,
    alertsLoaded,
    alertsError,
    alertsCheckedAt,
    fetchAlertsData,
    handleDeleteAlert,
    handleAlertSeen,
    handleShareRide,
    handleRevealContact,
  } = useApp();
  const uid = currentUser?.uid ?? "";

  // Rides marked seen during this visit keep their NEW badge until you leave the page.
  const newIdsRef = useRef<Record<string, Set<string>>>({});
  const stampedRef = useRef<Set<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteErrorId, setDeleteErrorId] = useState<string | null>(null);
  // Ticks every 30 seconds so "checked N min ago" stays right.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const eligibleFor = (alert: RideAlert) =>
    (alertMatches[alert.date] || [])
      .filter((r) => isRideEligibleForAlert(r, alert, uid, nowSeconds()))
      .sort((a, b) => a.departureAt.seconds - b.departureAt.seconds);

  // Mark this visit's new matches as seen (saved to the watched search, once per ride).
  useEffect(() => {
    for (const alert of alerts) {
      const unread = getUnreadRideIds(eligibleFor(alert), alert);
      if (unread.length === 0) continue;

      if (!newIdsRef.current[alert.id]) newIdsRef.current[alert.id] = new Set();
      for (const id of unread) newIdsRef.current[alert.id].add(id);

      const toStamp = unread.filter((id) => !stampedRef.current.has(`${alert.id}:${id}`));
      if (toStamp.length > 0) {
        for (const id of toStamp) stampedRef.current.add(`${alert.id}:${id}`);
        markAlertRidesSeen(alert.id, [...alert.seenRideIds, ...toStamp], alert.firstMatchSeenAt == null).catch(() => {});
        handleAlertSeen(alert.id, toStamp);
      }
    }
  }, [alerts, alertMatches, uid, handleAlertSeen]);

  const refresh = () => {
    if (uid) void fetchAlertsData(uid, { fresh: true });
  };

  const remove = async (alertId: string) => {
    setDeleteErrorId(null);
    setDeletingId(alertId);
    try {
      await handleDeleteAlert(alertId);
    } catch {
      setDeleteErrorId(alertId);
    } finally {
      setDeletingId(null);
    }
  };

  const refreshButton = (
    <button
      type="button"
      className="ix-roundbtn"
      aria-label="Refresh watched searches"
      onClick={refresh}
      disabled={alertsLoading}
    >
      <span className={cn("ix-refresh", alertsLoading && "is-spinning")}>
        <RefreshIcon size={18} />
      </span>
    </button>
  );

  let body;
  if (!alertsLoaded && alertsError) {
    body = (
      <div className="ix-empty">
        <h2>Couldn't load your watched searches</h2>
        <p>Check your connection and try again.</p>
        <div className="ix-empty__actions">
          <button type="button" className="ix-btn ix-btn--outline" onClick={refresh}>
            <RefreshIcon size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  } else if (!alertsLoaded) {
    body = (
      <div className="ix-profile__skeleton" aria-label="Loading your watched searches">
        <span />
        <span />
      </div>
    );
  } else if (alerts.length === 0) {
    body = (
      <div className="ix-empty">
        <span className="ix-empty__icon" aria-hidden="true">
          <BellIcon size={22} />
        </span>
        <h2>You aren’t watching any searches yet</h2>
        <p>Search for a ride and tap Watch this search. New matches will show up here.</p>
        <div className="ix-empty__actions">
          <button type="button" className="ix-btn ix-btn--primary" onClick={() => navigate("/search")}>
            <SearchIcon />
            Find a ride
          </button>
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <p className="ix-hint">
          Watching {alerts.length} of {MAX_ALERTS} searches
          {alertsCheckedAt > 0 && <>, checked {agoText(alertsCheckedAt, Math.max(nowMs, alertsCheckedAt))}</>}. New
          matches also show on the bell on Home. Tap ↻ to check again.
        </p>
        {alertsError && (
          <p role="alert" className="ix-error">
            Couldn't check for new rides just now. These are the matches found earlier.
          </p>
        )}
        {alerts.map((alert) => {
          const rides = eligibleFor(alert);
          const unread = new Set(getUnreadRideIds(rides, alert));
          const isNew = (id: string) => unread.has(id) || Boolean(newIdsRef.current[alert.id]?.has(id));
          const newCount = rides.filter((r) => isNew(r.id)).length;
          const deleting = deletingId === alert.id;
          return (
            <section key={alert.id} className="ix-alert" aria-label={`Watched search for ${formatFullDate(alert.date)}`}>
              <div className="ix-alert__head">
                <span className="ix-alert__icon" aria-hidden="true">
                  <BellIcon size={17} />
                </span>
                <span className="ix-alert__what">
                  <span className="ix-route">
                    <End place={alert.from} />
                    <span className="ix-route__arrow">
                      <ArrowIcon size={13} />
                    </span>
                    <End place={alert.to} />
                  </span>
                  <span className="ix-alert__when">
                    {formatFullDate(alert.date)} · {rides.length === 1 ? "1 ride" : `${rides.length} rides`}
                  </span>
                </span>
                {newCount > 0 && <span className="ix-new">{newCount} NEW</span>}
                <button
                  type="button"
                  className="ix-iconbtn ix-iconbtn--danger"
                  aria-label="Stop watching this search"
                  disabled={alertsLoading || deleting}
                  aria-busy={deleting}
                  onClick={() => void remove(alert.id)}
                >
                  <TrashIcon size={17} />
                </button>
              </div>

              {deleteErrorId === alert.id && (
                <p role="alert" className="ix-error">
                  Couldn't stop watching this search. Please try again.
                </p>
              )}

              {rides.length === 0 ? (
                <p className="ix-alert__none">
                  Watching, nothing yet. Rides that match will show up here when someone posts one.
                </p>
              ) : (
                <div className="ix-cards">
                  {rides.map((ride) => (
                    <RideCard
                      key={ride.id}
                      ride={ride}
                      dark={isDark}
                      isNew={isNew(ride.id)}
                      onShare={handleShareRide}
                      onRevealContact={handleRevealContact}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </>
    );
  }

  return (
    <section className="ix-page animate-rise">
      <TopBar wideOnly />
      <PageHeader title="Watched searches" onBack={() => navigate("/app")} right={refreshButton} />
      <div className="ix-alerts">{body}</div>
      <Footer wideOnly />
    </section>
  );
}
