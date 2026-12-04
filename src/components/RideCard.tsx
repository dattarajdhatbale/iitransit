// ─────────────────────────────────────────────────────────────────────────────
// src/components/RideCard.tsx
//
// One ride, in the redesign's three looks:
//   • someone else's ride (Search, Watched searches, shared links): Show contact, then
//     WhatsApp and the number;
//   • your own upcoming ride (Profile): a ticket with your number, the seat stepper, Share
//     and Cancel, and how many students have viewed your number; with `compact` (Home's
//     "Your next ride"), just the ticket's details, without the number or the controls.
//     Cancel asks "Cancel this ride?" on the ticket itself; failures show on the ticket;
//   • your own past or cancelled ride (Profile history): a stamped stub.
// Share shows "Link copied" on its button, or the link to copy by hand if neither sharing nor
// copying works. How a ride is described (codes, status, seats, fare, dates) lives in
// utils/rideDisplay.ts.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import type { Ride } from "../types";
import { VEHICLE_LABELS } from "../constants";
import { REVEALS_PER_DAY, RevealLimitError } from "../utils/revealUtils";
import { getLocalDateISO, nowSeconds } from "../utils/dates";
import { cn } from "../utils/cn";
import {
  STATE_LABEL,
  fareView,
  formatClock,
  formatFullDate,
  formatPhone,
  formatRideDay,
  hasSeatNumbers,
  placeInfo,
  posterName,
  rideLink,
  rideState,
  seatView,
  whatsAppLink,
  type PlaceInfo,
  type ShareResult,
} from "../utils/rideDisplay";
import {
  ArrowIcon,
  CheckIcon,
  CloseIcon,
  EyeIcon,
  MinusIcon,
  PhoneIcon,
  PlusIcon,
  ShareIcon,
  WhatsAppIcon,
} from "./ixIcons";

type RideCardProps = {
  ride: Ride;
  dark: boolean; // kept for callers; the look now follows html.dark-mode through CSS tokens
  showActions?: boolean; // true on the poster's own rides (Profile)
  // Cancelling and changing seats throw on failure; the ticket then says so.
  onCancel?: (id: string) => Promise<void> | void;
  onUpdateSeats?: (id: string, newSeats: number) => Promise<void> | void;
  onShare?: (ride: Ride) => Promise<ShareResult> | void;
  highlight?: boolean; // a shared link's ride pulses briefly
  // Loads the ride's phone number (db.ts → revealContact). For other people's rides this records
  // a reveal; the poster's own upcoming rides load their number when shown.
  onRevealContact?: (ride: Ride) => Promise<string>;
  // Own upcoming rides: how many students have viewed the number, and hiding that note.
  viewCount?: number;
  onDismissViews?: (id: string) => void;
  // Own upcoming ride on Home: the ticket's details only (no number, so no read for it, and no
  // buttons, so the whole card can be one link).
  compact?: boolean;
  // Someone else's ride on Watched searches that you haven't seen before: a NEW badge.
  isNew?: boolean;
  // The landing page's example cards: no element id (so two examples can't clash with each other
  // or with a real ride), and WhatsApp is a label, not a link, so an example number never opens a chat.
  demo?: boolean;
};

const hubClass = (place: PlaceInfo) => (place.hub ? `ix-hub-${place.hub}` : undefined);

const vehicleName = (ride: Ride) => VEHICLE_LABELS[ride.vehicleType] ?? ride.vehicleType ?? "Other";

export function RideCard({
  ride,
  showActions = false,
  onCancel,
  onUpdateSeats,
  onShare,
  highlight,
  onRevealContact,
  viewCount = 0,
  onDismissViews,
  compact = false,
  isNew = false,
  demo = false,
}: RideCardProps) {
  const [contact, setContact] = useState<string | null>(null);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState("");
  const [flash, setFlash] = useState(false);
  // Your own ticket: the "Cancel this ride?" question, a cancel or seat change in progress, and
  // what went wrong with one.
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "seats" | null>(null);
  const [actionError, setActionError] = useState("");
  // Share: "copied" briefly after the link was copied; "failed" when neither sharing nor copying worked.
  const [shareState, setShareState] = useState<"copied" | "failed" | null>(null);
  const shareTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shareTimer.current), []);

  const state = rideState(
    {
      status: ride.status,
      departureSeconds: ride.departureAt?.seconds ?? 0,
      totalSeats: ride.totalSeats,
      availableSeats: ride.availableSeats,
    },
    nowSeconds(),
  );
  const isOwnUpcoming = showActions && (state === "available" || state === "full");

  const loadContact = async () => {
    if (!onRevealContact || contactLoading) return;
    setContactLoading(true);
    setContactError("");
    try {
      setContact(await onRevealContact(ride));
    } catch (err) {
      setContactError(
        err instanceof RevealLimitError
          ? `You've seen ${REVEALS_PER_DAY} numbers in the last 24 hours. Try again after ${formatClock(err.resetAtMs)}.`
          : "Couldn't load the number. Please try again.",
      );
    } finally {
      setContactLoading(false);
    }
  };

  // Your own upcoming rides show your number straight away (past ones and Home's compact
  // ticket don't need it).
  useEffect(() => {
    if (isOwnUpcoming && !compact) void loadContact();
  }, [isOwnUpcoming, compact, ride.id]);

  useEffect(() => {
    if (highlight) setFlash(true);
  }, [highlight]);

  const from = placeInfo(ride.from);
  const to = placeInfo(ride.to);
  const seats = seatView(ride);
  const fare = fareView(ride.farePerPerson, ride.totalSeats);
  const today = getLocalDateISO();
  // The ride's colour is its transit hub's (the end of the route that is a hub).
  const routeHub = to.hub ? to : from.hub ? from : null;

  const share = async () => {
    if (!onShare) return;
    window.clearTimeout(shareTimer.current);
    setShareState(null);
    const result = await onShare(ride);
    if (result === "copied") {
      setShareState("copied");
      shareTimer.current = window.setTimeout(() => setShareState(null), 2500);
    } else if (result === "failed") {
      setShareState("failed");
    }
  };

  const cancel = async () => {
    if (!onCancel || busy) return;
    setBusy("cancel");
    setActionError("");
    try {
      await onCancel(ride.id);
      setConfirmCancel(false);
    } catch {
      setActionError("Couldn't cancel the ride. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const changeSeats = async (next: number) => {
    if (!onUpdateSeats || busy) return;
    setBusy("seats");
    setActionError("");
    try {
      await onUpdateSeats(ride.id, next);
    } catch {
      setActionError("Couldn't change the seats. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const shareButton = onShare ? (
    <button
      type="button"
      className={cn("ix-iconbtn", shareState === "copied" && "is-done")}
      aria-label={shareState === "copied" ? "Link copied" : "Share this ride"}
      onClick={(e) => {
        e.stopPropagation();
        void share();
      }}
    >
      {shareState === "copied" ? <CheckIcon size={17} /> : <ShareIcon />}
      <span className="ix-sr" role="status">
        {shareState === "copied" ? "Link copied" : ""}
      </span>
    </button>
  ) : null;

  const messages = [contactError, actionError].filter(Boolean);
  const error =
    messages.length > 0 || shareState === "failed" ? (
      <>
        {messages.map((m) => (
          <p key={m} role="alert" className="ix-error">
            {m}
          </p>
        ))}
        {shareState === "failed" && (
          <p role="alert" className="ix-error">
            Couldn't share or copy. Copy this link: <span className="ix-copytext">{rideLink(window.location.origin, ride.id)}</span>
          </p>
        )}
      </>
    ) : null;

  const seatsBlock = (
    <div className="ix-seats">
      <div className="ix-seats__row">
        <span>{seats.text}</span>
        <span className="ix-seats__fare">
          {fare.total}
          <strong>{fare.each}</strong>
        </span>
      </div>
      {seats.known && (
        <span
          role="img"
          aria-label={seats.aria}
          className={cn("ix-bar", state !== "available" && "is-muted")}
        >
          <span style={{ width: `${seats.percentTaken}%` }} />
        </span>
      )}
    </div>
  );

  // ── Your own past or cancelled ride ─────────────────────────────────────────
  if (showActions && !isOwnUpcoming) {
    const details = [
      `${formatFullDate(ride.date)} · ${ride.time}`,
      vehicleName(ride),
      fare.total ? fare.total.replace(/ · $/, "") : fare.each,
    ];
    return (
      <article id={demo ? undefined : `ride-${ride.id}`} className="ix-stub">
        <div className="ix-stub__top">
          <span className="ix-route">
            <span className="ix-code">{from.code}</span>
            <span className="ix-route__arrow">
              <ArrowIcon size={13} />
            </span>
            <span className="ix-code">{to.code}</span>
          </span>
          <span className="ix-stamp">{STATE_LABEL[state].toUpperCase()}</span>
        </div>
        <span className="ix-stub__meta">{details.join(" · ")}</span>
      </article>
    );
  }

  // ── Your own upcoming ride ──────────────────────────────────────────────────
  if (isOwnUpcoming) {
    const free = ride.availableSeats ?? 0;
    const total = ride.totalSeats ?? 0;
    const canEditSeats = hasSeatNumbers(ride) && !!onUpdateSeats;
    const showViews = viewCount > 0 && ride.status === "active";
    return (
      <article
        id={compact || demo ? undefined : `ride-${ride.id}`}
        className={cn("ix-ticket", compact && "ix-ticket--compact", routeHub && hubClass(routeHub))}
      >
        <div className="ix-ticket__main">
          <div className="ix-ticket__head">
            <span>
              {formatRideDay(ride.date, today)} · {vehicleName(ride)}
            </span>
            <span className={`ix-pill ix-pill--${state}`}>{STATE_LABEL[state]}</span>
          </div>

          <div className="ix-ticket__route">
            <span className={cn("ix-place", hubClass(from))}>
              <span className="ix-place__code">{from.code}</span>
              <span className="ix-place__sub">{from.short}</span>
            </span>
            <span className="ix-leg">
              <span className="ix-time">{ride.time}</span>
              <span className="ix-leg__line" aria-hidden="true">
                <span />
                <ArrowIcon size={16} />
              </span>
            </span>
            <span className={cn("ix-place ix-place--to", hubClass(to))}>
              <span className="ix-place__code">{to.code}</span>
              <span className="ix-place__sub">{to.short}</span>
            </span>
          </div>

          {seatsBlock}

          {ride.notes && <p className="ix-note">“{ride.notes}”</p>}

          {!compact && (
            <span className="ix-yours">
              <PhoneIcon size={14} />
              Your number on this ride:{" "}
              <span className="ix-number">{contact ? formatPhone(contact) : contactLoading ? "…" : "—"}</span>
            </span>
          )}

          {!compact && showViews && (
            <div className="ix-nudge">
              <EyeIcon />
              <span>
                {viewCount} {viewCount === 1 ? "student has" : "students have"} viewed your number. Set seats to 0
                when you’re full to stop messages.
              </span>
              {onDismissViews && (
                <button
                  type="button"
                  className="ix-x"
                  aria-label="Hide this note"
                  onClick={() => onDismissViews(ride.id)}
                >
                  <CloseIcon />
                </button>
              )}
            </div>
          )}

          {error}
        </div>

        {!compact && (
          <div className="ix-ticket__stub">
            {confirmCancel ? (
              <div className="ix-confirm" role="group" aria-label="Cancel this ride?">
                <span className="ix-confirm__text">Cancel this ride? Students won’t see it any more.</span>
                <div className="ix-confirm__actions">
                  <button
                    type="button"
                    className="ix-btn ix-btn--outline"
                    autoFocus
                    disabled={busy === "cancel"}
                    onClick={() => setConfirmCancel(false)}
                  >
                    Keep it
                  </button>
                  <button
                    type="button"
                    className="ix-btn ix-btn--danger-solid"
                    disabled={busy === "cancel"}
                    aria-busy={busy === "cancel"}
                    onClick={() => void cancel()}
                  >
                    {busy === "cancel" ? "Cancelling…" : "Yes, cancel"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {canEditSeats ? (
                  <div className="ix-stepper" role="group" aria-label="Seats available">
                    <button
                      type="button"
                      className="ix-step"
                      aria-label="One fewer seat available"
                      disabled={free <= 0 || busy !== null}
                      onClick={() => void changeSeats(Math.max(0, free - 1))}
                    >
                      <MinusIcon />
                    </button>
                    <span className="ix-stepper__value" aria-live="polite">
                      <strong>{free}</strong>
                      <span>{free === 1 ? "seat" : "seats"}</span>
                    </span>
                    <button
                      type="button"
                      className="ix-step"
                      aria-label="One more seat available"
                      disabled={free >= total || busy !== null}
                      onClick={() => void changeSeats(Math.min(total, free + 1))}
                    >
                      <PlusIcon />
                    </button>
                  </div>
                ) : (
                  <span />
                )}
                <div className="ix-ticket__actions">
                  {shareButton}
                  {onCancel && (
                    <button
                      type="button"
                      className="ix-btn ix-btn--danger"
                      disabled={busy !== null}
                      onClick={() => {
                        setActionError("");
                        setConfirmCancel(true);
                      }}
                    >
                      Cancel ride
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </article>
    );
  }

  // ── Someone else's ride ─────────────────────────────────────────────────────
  const dim = state !== "available";
  return (
    <article
      id={demo ? undefined : `ride-${ride.id}`}
      className={cn("ix-ride", dim && "is-dim", routeHub && hubClass(routeHub), flash && "ix-flash")}
      onAnimationEnd={() => setFlash(false)}
    >
      <div className="ix-ride__top ix-dim">
        <span className="ix-route">
          <span className={cn("ix-code", hubClass(from))}>{from.code}</span>
          <span className="ix-route__arrow">
            <ArrowIcon />
          </span>
          <span className={cn("ix-code", hubClass(to))}>{to.code}</span>
        </span>
        <span className="ix-badges">
          {isNew && <span className="ix-new">NEW</span>}
          <span className={`ix-pill ix-pill--${state}`}>{STATE_LABEL[state]}</span>
        </span>
      </div>

      <div className="ix-when ix-dim">
        <span className="ix-time">{ride.time}</span>
        <span className="ix-meta">
          {formatRideDay(ride.date, today)} · {vehicleName(ride)}
        </span>
      </div>

      <div className="ix-dim">{seatsBlock}</div>

      {ride.notes && <p className="ix-note ix-dim">“{ride.notes}”</p>}

      <div className="ix-ride__foot">
        <div className="ix-ride__contact">
          {contact ? (
            <span className="ix-revealed">
              {demo ? (
                <span className="ix-btn ix-btn--wa">
                  <WhatsAppIcon />
                  WhatsApp
                </span>
              ) : (
                <a
                  className="ix-btn ix-btn--wa"
                  href={whatsAppLink(contact, ride)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon />
                  WhatsApp
                </a>
              )}
              <span className="ix-number">{formatPhone(contact)}</span>
            </span>
          ) : state === "available" ? (
            onRevealContact && (
              <button
                type="button"
                className="ix-btn ix-btn--primary"
                onClick={() => void loadContact()}
                disabled={contactLoading}
                aria-busy={contactLoading}
              >
                <PhoneIcon />
                {contactLoading ? "Loading…" : "Show contact"}
              </button>
            )
          ) : (
            <span className="ix-unavailable">
              {state === "full"
                ? "This ride is full."
                : state === "departed"
                  ? "This ride has left."
                  : "This ride was cancelled."}
            </span>
          )}
          <span className="ix-by">Posted by {posterName(ride.postedBy)}</span>
        </div>
        {state !== "cancelled" && shareButton}
      </div>

      {error}
    </article>
  );
}
