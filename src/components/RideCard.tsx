import { useEffect, useState } from "react";
import { RevealLimitError } from "../db";
import type { Ride } from "../types";
import { VEHICLE_LABELS } from "../constants";
import { REVEALS_PER_DAY } from "../utils/revealUtils";
import { formatDeparture, nowSeconds } from "../utils/dates";
import { cn } from "../utils/cn";
import { ShareIcon, WhatsAppIcon } from "./icons";

// A single ride result card — used on both Search and My Rides pages.
export function RideCard({
  ride,
  dark,
  showActions = false,
  onCancel,
  onUpdateSeats,
  onShare,
  highlight,
  onRevealContact,
}: {
  ride: Ride;
  dark: boolean;
  showActions?: boolean;
  onCancel?: (id: string) => void;
  onUpdateSeats?: (id: string, newSeats: number) => void;
  onShare?: (ride: Ride) => void;
  highlight?: boolean;
  // Loads the ride's phone number (db.ts → revealContact). For other people's rides this records
  // a reveal; the poster's own cards (showActions) load their number when shown.
  onRevealContact?: (ride: Ride) => Promise<string>;
}) {
  const [contact, setContact] = useState<string | null>(null);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState("");
  const [isHighlighted, setIsHighlighted] = useState(false);

  const loadContact = async () => {
    if (!onRevealContact || contactLoading) return;
    setContactLoading(true);
    setContactError("");
    try {
      setContact(await onRevealContact(ride));
    } catch (err) {
      setContactError(
        err instanceof RevealLimitError
          ? `You've seen ${REVEALS_PER_DAY} numbers in the last 24 hours. Try again after ${new Date(
              err.resetAtMs,
            ).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.`
          : "Couldn't load the number. Please try again.",
      );
    } finally {
      setContactLoading(false);
    }
  };

  // The poster's own cards show their number straight away.
  useEffect(() => {
    if (showActions) void loadContact();
  }, [showActions, ride.id]);

  useEffect(() => {
    if (highlight) setIsHighlighted(true);
  }, [highlight]);

  const isPast = ride.departureAt.seconds < nowSeconds();
  const isCancelled = ride.status === "cancelled";

  // Availability badge
  const hasSeatData = ride.totalSeats !== undefined && ride.availableSeats !== undefined;
  const derivedIsAvailable = hasSeatData ? ride.availableSeats! > 0 : true;

  const availBadge = isCancelled
    ? { label: "Cancelled", cls: dark ? "bg-red-900/40 text-red-400" : "bg-red-100 text-red-700" }
    : isPast
      ? { label: "Departed", cls: dark ? "bg-slate-700/40 text-slate-400" : "bg-slate-100 text-slate-500" }
      : derivedIsAvailable
        ? { label: "Available", cls: dark ? "bg-emerald-900/40 text-emerald-400" : "bg-emerald-100 text-emerald-700" }
        : { label: "Full", cls: dark ? "bg-amber-900/40 text-amber-400" : "bg-amber-100 text-amber-700" };

  return (
    <div
      id={`ride-${ride.id}`}
      className={cn(
        "rounded-2xl border p-5 space-y-2 transition-opacity",
        dark ? "border-[rgba(255,255,255,0.06)] bg-[#121A2E]"
          : "border-[#ddd2ea] bg-white/90",
        (isCancelled || isPast) && "opacity-60",
        isHighlighted && "ride-highlight",
      )}
      onAnimationEnd={() => setIsHighlighted(false)}
    >
      {/* Route + badge */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <p className={cn("text-lg font-semibold", dark ? "text-slate-100" : "text-[#383a4e]")}>
          {ride.from} → {ride.to}
        </p>
        <span className={cn("rounded-full px-3 py-0.5 text-sm font-medium", availBadge.cls)}>
          {availBadge.label}
        </span>
      </div>

      {/* Time + vehicle */}
      <p className={cn("text-sm", dark ? "text-slate-300" : "text-[#686978]")}>
        {formatDeparture(ride.departureAt)} &nbsp;·&nbsp; {VEHICLE_LABELS[ride.vehicleType] ?? ride.vehicleType}
      </p>

      {/* Fare */}
      <p className={cn("text-sm", dark ? "text-slate-300" : "text-[#686978]")}>
        Fare: {ride.farePerPerson !== null ? `₹${ride.farePerPerson} total` : "Contact to discuss"}
      </p>

      {/* Seat Availability */}
      {hasSeatData && (
        <p className={cn("text-sm", dark ? "text-slate-300" : "text-[#686978]")}>
          Seats: <strong className={dark ? "text-slate-100" : "text-slate-900"}>{ride.availableSeats} / {ride.totalSeats}</strong> available
        </p>
      )}

      {/* Notes (only if non-empty) */}
      {ride.notes && (
        <p className={cn("text-sm italic", dark ? "text-slate-400" : "text-[#888]")}>
          "{ride.notes}"
        </p>
      )}

      {/* Bottom section: Contact block on left, Share button on right */}
      <div className="flex items-center justify-between gap-2 mt-2 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          {showActions ? (
            <p className={cn("text-sm font-medium", dark ? "text-[#CBD5E1]" : "text-[#5a4f72]")}>
              Contact: {contact ?? (contactLoading ? "…" : "—")}
            </p>
          ) : !contact ? (
            <button
              type="button"
              onClick={() => void loadContact()}
              disabled={contactLoading}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                dark
                  ? "bg-[#1A2540] text-[#CBD5E1] border border-[rgba(255,255,255,0.06)] hover:bg-[#1E2D4A] hover:text-[#F8FAFC]"
                  : "bg-[#eee6f5] text-[#5a4f72] hover:bg-[#e0d4f0]",
              )}
            >
              {contactLoading ? "Loading…" : "Show Contact"}
            </button>
          ) : (
            <a
              href={`https://wa.me/91${contact}?text=${encodeURIComponent(`Hi, I saw your ride on IITransit from ${ride.from} to ${ride.to} on ${ride.date}. Is it still available?`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-green-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-500 transition-all"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
          )}

          {!showActions && (
            <p className={cn("text-xs", dark ? "text-slate-500" : "text-slate-400")}>
              Posted by {ride.postedBy.name || ride.postedBy.email}
            </p>
          )}
        </div>

        {onShare && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShare(ride);
            }}
            aria-label="Share ride"
            className={cn(
              "rounded-full p-1.5 transition-all hover:opacity-80",
              dark ? "text-slate-400 hover:text-slate-200"
                : "text-slate-500 hover:text-slate-700",
            )}
          >
            <ShareIcon />
          </button>
        )}
      </div>

      {contactError && (
        <p role="alert" className={cn("text-sm", dark ? "text-amber-300" : "text-amber-800")}>
          {contactError}
        </p>
      )}

      {/* Action buttons — only shown on My Rides page */}
      {showActions && !isCancelled && !isPast && (
        <div className="flex gap-3 pt-2 flex-wrap items-center">
          {hasSeatData && (
            <div className="flex items-center gap-2 rounded-full border px-3 py-1.5" style={{ borderColor: dark ? 'rgba(255,255,255,0.1)' : '#ddd2ea' }}>
              <span className={cn("text-sm font-medium mr-1", dark ? "text-slate-300" : "text-[#5a4f72]")}>Seats:</span>
              <button
                type="button"
                onClick={() => onUpdateSeats?.(ride.id, Math.max(0, ride.availableSeats! - 1))}
                disabled={ride.availableSeats === 0}
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full transition-opacity disabled:opacity-30",
                  dark ? "bg-slate-700 text-slate-100 hover:bg-slate-600" : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                )}
              >
                -
              </button>
              <span className={cn("w-4 text-center text-sm font-bold", dark ? "text-slate-100" : "text-slate-900")}>
                {ride.availableSeats}
              </span>
              <button
                type="button"
                onClick={() => onUpdateSeats?.(ride.id, Math.min(ride.totalSeats!, ride.availableSeats! + 1))}
                disabled={ride.availableSeats === ride.totalSeats}
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full transition-opacity disabled:opacity-30",
                  dark ? "bg-slate-700 text-slate-100 hover:bg-slate-600" : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                )}
              >
                +
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onCancel?.(ride.id)}
            className="rounded-full px-5 py-2 text-sm font-semibold bg-red-100 text-red-700 hover:bg-red-200 transition-all"
          >
            Cancel Ride
          </button>
        </div>
      )}
    </div>
  );
}
