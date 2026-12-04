// ─────────────────────────────────────────────────────────────────────────────
// src/components/BoardRow.tsx
//
// One row of Home's "Leaving soon" board: time and day, destination, origin, vehicle, free seats
// and the fare each. It is a link to the ride on Find a ride (/search?id=…); a plain click calls
// onOpen instead, so the app navigates without reloading.
// Kept apart from LeavingSoon.tsx (which loads the rides from Firestore) so the landing page can
// draw the same rows without loading Firebase.
// ─────────────────────────────────────────────────────────────────────────────

import type { MouseEvent } from "react";
import { cn } from "../utils/cn";
import { formatRideDay, hasSeatNumbers, placeInfo } from "../utils/rideDisplay";
import { boardFare, boardVehicle, type BoardRide } from "../utils/homeDisplay";

// A plain click opens the ride in the app; a click with a modifier key (new tab) is left to the browser.
export function isPlainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

export function BoardRow({ ride, todayISO, onOpen }: { ride: BoardRide; todayISO: string; onOpen: () => void }) {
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
