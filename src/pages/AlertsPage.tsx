// ─────────────────────────────────────────────────────────────────────────────
// src/pages/AlertsPage.tsx
//
// Watched searches: each alert with its matching rides, marking new ones as seen.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { markAlertRidesSeen } from "../db";
import type { Ride } from "../types";
import { getUnreadRideIds, isRideEligibleForAlert, type RideAlert } from "../utils/alertUtils";
import { formatShortDate, nowSeconds } from "../utils/dates";
import { cn } from "../utils/cn";
import { BackButton } from "../components/BackButton";
import { RefreshIcon, TrashIcon } from "../components/icons";

export interface AlertsPageProps {
  alerts: RideAlert[];
  alertMatches: Record<string, Ride[]>;
  uid: string;
  loading: boolean;
  error: boolean;
  isDark: boolean;
  cardBg: string;
  heading: string;
  muted: string;
  btnMain: string;
  btnCyan: string;
  renderRide: (ride: Ride) => ReactNode;
  onDelete: (alertId: string) => Promise<void>;
  onSeen: (alertId: string, newlySeenIds: string[]) => void;
  onRefresh: () => void;
}

export function AlertsPage({
  alerts,
  alertMatches,
  uid,
  loading,
  error,
  isDark,
  cardBg,
  heading,
  muted,
  btnMain,
  renderRide,
  onDelete,
  onSeen,
  onRefresh,
}: AlertsPageProps) {
  const navigate = useNavigate();
  const newIdsRef = useRef<Record<string, Set<string>>>({});
  const stampedRef = useRef<Set<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteErrorId, setDeleteErrorId] = useState<string | null>(null);

  useEffect(() => {
    for (const alert of alerts) {
      const allRides = alertMatches[alert.date] || [];
      const eligibleRides = allRides.filter((r) =>
        isRideEligibleForAlert(r, alert, uid, nowSeconds())
      );
      const unread = getUnreadRideIds(eligibleRides, alert);
      if (unread.length === 0) continue;

      if (!newIdsRef.current[alert.id]) {
        newIdsRef.current[alert.id] = new Set();
      }
      for (const id of unread) {
        newIdsRef.current[alert.id].add(id);
      }

      const toStamp = unread.filter((id) => !stampedRef.current.has(`${alert.id}:${id}`));
      if (toStamp.length > 0) {
        for (const id of toStamp) {
          stampedRef.current.add(`${alert.id}:${id}`);
        }
        markAlertRidesSeen(alert.id, [...alert.seenRideIds, ...toStamp], alert.firstMatchSeenAt == null).catch(() => {});
        onSeen(alert.id, toStamp);
      }
    }
  }, [alerts, alertMatches, uid, onSeen]);

  const handleDelete = async (alertId: string) => {
    setDeleteErrorId(null);
    setDeletingId(alertId);
    try {
      await onDelete(alertId);
    } catch {
      setDeleteErrorId(alertId);
    } finally {
      setDeletingId(null);
    }
  };

  const newBadgeClass = isDark
    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
    : "bg-cyan-100 text-cyan-800 border border-cyan-300";

  return (
    <section className="mx-auto flex min-h-[85vh] w-full max-w-4xl animate-rise flex-col">
      <BackButton onClick={() => navigate("/app")} dark={isDark} />
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <div className={cn("rounded-3xl p-6 md:p-8 shadow-xl", cardBg)}>
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className={cn("text-2xl md:text-3xl font-bold", heading)}>
              Watched searches
            </h2>
            <button
              type="button"
              aria-label="Refresh alerts"
              onClick={onRefresh}
              disabled={loading}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition-all focus:outline-none",
                isDark
                  ? "bg-[#1A2540] text-slate-300 hover:text-white border border-[rgba(255,255,255,0.06)]"
                  : "bg-slate-100 text-slate-600 hover:text-slate-900 border border-[#ddd2ea]",
                loading && "opacity-50 cursor-not-allowed"
              )}
            >
              <RefreshIcon className={cn("h-5 w-5", loading && "animate-spin")} />
            </button>
          </div>

          {loading && (
            <div className="mb-4 text-center">
              <span className={cn("text-xs tracking-wide animate-pulse", muted)}>
                Checking for updates…
              </span>
            </div>
          )}

          {error && alerts.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className={cn("text-lg", muted)}>Couldn't load your alerts.</p>
              <button
                type="button"
                onClick={onRefresh}
                className={cn("rounded-full px-6 py-2 text-sm font-semibold transition-all", btnMain)}
              >
                Retry
              </button>
            </div>
          ) : !loading && alerts.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className={cn("text-lg", muted)}>You aren't watching any searches yet.</p>
              <button
                type="button"
                onClick={() => navigate("/search")}
                className={cn("rounded-full px-6 py-2 text-sm font-semibold transition-all", btnMain)}
              >
                Search rides
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {alerts.map((alert) => {
                const allRides = alertMatches[alert.date] || [];
                const eligibleRides = allRides
                  .filter((r) =>
                    isRideEligibleForAlert(r, alert, uid, nowSeconds())
                  )
                  .sort((a, b) => a.departureAt.seconds - b.departureAt.seconds);

                const currentUnreadSet = new Set(getUnreadRideIds(eligibleRides, alert));

                return (
                  <div
                    key={alert.id}
                    className={cn(
                      "rounded-2xl p-4 md:p-5 border transition-all",
                      isDark
                        ? "border-[rgba(255,255,255,0.08)] bg-[#10172A]"
                        : "border-[#e0d6ed] bg-white/70"
                    )}
                  >
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="min-w-0">
                        <span className={cn("font-semibold text-base md:text-lg block", heading)}>
                          {formatShortDate(alert.date)} · {alert.from || "Any"} to {alert.to || "Any"}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Stop watching this search"
                        disabled={loading || deletingId === alert.id}
                        onClick={() => handleDelete(alert.id)}
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all",
                          isDark
                            ? "text-slate-400 hover:text-red-400 hover:bg-red-950/30"
                            : "text-slate-500 hover:text-red-600 hover:bg-red-50",
                          (loading || deletingId === alert.id) && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>

                    {deleteErrorId === alert.id && (
                      <p className="text-xs text-red-500 mb-2">
                        Could not remove alert. Please try again.
                      </p>
                    )}

                    {eligibleRides.length === 0 ? (
                      <p className={cn("text-sm py-2", muted)}>Watching, nothing yet.</p>
                    ) : (
                      <div className="space-y-3 mt-3">
                        {eligibleRides.map((ride) => {
                          const isNew =
                            currentUnreadSet.has(ride.id) ||
                            Boolean(newIdsRef.current[alert.id]?.has(ride.id));
                          return (
                            <div key={ride.id} className="relative space-y-1">
                              {isNew && (
                                <div className="flex justify-end mb-1">
                                  <span
                                    className={cn(
                                      "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider",
                                      newBadgeClass
                                    )}
                                  >
                                    New
                                  </span>
                                </div>
                              )}
                              {renderRide(ride)}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
