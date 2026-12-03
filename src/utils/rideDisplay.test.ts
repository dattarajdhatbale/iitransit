import { describe, expect, it } from "vitest";
import {
  fareView,
  formatFullDate,
  formatPhone,
  formatRideDay,
  formatShortDate,
  hasSeatNumbers,
  placeInfo,
  posterName,
  rideLink,
  rideState,
  seatView,
  shareText,
  whatsAppLink,
} from "./rideDisplay";

const NOW = 1_800_000_000; // seconds

describe("placeInfo", () => {
  it("gives each transit hub its board code and colour", () => {
    expect(placeInfo("Khurda Road Junction Railway Station")).toMatchObject({ code: "KUR", kind: "hub", hub: "kur", icon: "train" });
    expect(placeInfo("Bhubaneswar Railway Station")).toMatchObject({ code: "BBS", hub: "bbs" });
    expect(placeInfo("Biju Patnaik International Airport")).toMatchObject({ code: "BBI", hub: "bbi", icon: "plane" });
    expect(placeInfo("Baramunda ISBT (BSABT)")).toMatchObject({ code: "ISBT", hub: "isbt", icon: "bus" });
  });

  it("shows campus places by their own name, marked Campus", () => {
    expect(placeInfo("MHR")).toEqual({ code: "MHR", short: "Campus", kind: "campus" });
    expect(placeInfo("Main Gate")).toEqual({ code: "Main Gate", short: "Campus", kind: "campus" });
  });

  it("shows an unknown place as written", () => {
    expect(placeInfo("Puri")).toEqual({ code: "Puri", short: "", kind: "other" });
    expect(placeInfo("").code).toBe("?");
  });
});

describe("rideState", () => {
  const base = { status: "active", departureSeconds: NOW + 3600, totalSeats: 3, availableSeats: 2 };

  it("is available with a free seat before departure", () => {
    expect(rideState(base, NOW)).toBe("available");
  });

  it("is full at zero free seats", () => {
    expect(rideState({ ...base, availableSeats: 0 }, NOW)).toBe("full");
  });

  it("is departed once the departure time has passed, even if full", () => {
    expect(rideState({ ...base, departureSeconds: NOW - 1, availableSeats: 0 }, NOW)).toBe("departed");
  });

  it("is cancelled whatever the time or seats", () => {
    expect(rideState({ ...base, status: "cancelled", departureSeconds: NOW - 10 }, NOW)).toBe("cancelled");
  });

  it("treats a ride without seat numbers as available", () => {
    expect(rideState({ status: "active", departureSeconds: NOW + 60 }, NOW)).toBe("available");
  });
});

describe("seatView", () => {
  it("describes free seats and fills the bar with the taken ones", () => {
    expect(seatView({ totalSeats: 3, availableSeats: 2 })).toMatchObject({
      text: "2 of 3 seats available",
      taken: 1,
      percentTaken: 33,
      aria: "1 of 3 seats taken",
      known: true,
    });
  });

  it("says full when no seat is free", () => {
    expect(seatView({ totalSeats: 4, availableSeats: 0 })).toMatchObject({ text: "Full · 4 seats", percentTaken: 100 });
  });

  it("uses the singular for one seat", () => {
    expect(seatView({ totalSeats: 1, availableSeats: 1 }).text).toBe("1 of 1 seat available");
  });

  it("keeps bad numbers inside the bar", () => {
    expect(seatView({ totalSeats: 3, availableSeats: 5 }).percentTaken).toBe(0);
    expect(seatView({ totalSeats: 3, availableSeats: -2 }).percentTaken).toBe(100);
  });

  it("has no bar for old rides without seat numbers", () => {
    expect(hasSeatNumbers({})).toBe(false);
    expect(hasSeatNumbers({ totalSeats: 0, availableSeats: 0 })).toBe(false);
    expect(seatView({})).toMatchObject({ text: "Seats: ask the poster", known: false });
  });
});

describe("fareView", () => {
  it("splits the total across every seat, rounding up", () => {
    expect(fareView(250, 3)).toEqual({ total: "₹250 total · ", each: "₹84 each" });
    expect(fareView(600, 4)).toEqual({ total: "₹600 total · ", each: "₹150 each" });
  });

  it("shows only the total when it can't be split", () => {
    expect(fareView(300, 1)).toEqual({ total: "", each: "₹300 total" });
    expect(fareView(300, undefined)).toEqual({ total: "", each: "₹300 total" });
  });

  it("says Free for zero and Fare: discuss when there is none", () => {
    expect(fareView(0, 3).each).toBe("Free");
    expect(fareView(null, 3)).toEqual({ total: "", each: "Fare: discuss" });
    expect(fareView(undefined, 3).each).toBe("Fare: discuss");
    expect(fareView(Number.NaN, 3).each).toBe("Fare: discuss");
  });
});

describe("dates, Indian order", () => {
  it("writes the full date as weekday, date, month, year", () => {
    expect(formatFullDate("2026-12-03")).toBe("Thu, 3 Dec 2026");
    expect(formatFullDate("2027-01-01")).toBe("Fri, 1 Jan 2027");
  });

  it("adds the year to a short date only when it isn't this year", () => {
    expect(formatShortDate("2026-12-04", "2026-12-03")).toBe("Fri, 4 Dec");
    expect(formatShortDate("2027-01-02", "2026-12-30")).toBe("Sat, 2 Jan 2027");
  });

  it("says Today and Tomorrow, across month and year ends", () => {
    expect(formatRideDay("2026-12-03", "2026-12-03")).toBe("Today");
    expect(formatRideDay("2026-12-04", "2026-12-03")).toBe("Tomorrow");
    expect(formatRideDay("2027-01-01", "2026-12-31")).toBe("Tomorrow");
    expect(formatRideDay("2026-03-01", "2026-02-28")).toBe("Tomorrow");
    expect(formatRideDay("2026-12-05", "2026-12-03")).toBe("Sat, 5 Dec");
  });

  it("leaves a malformed date as written", () => {
    expect(formatFullDate("2026-13-40")).toBe("2026-13-40");
    expect(formatRideDay("soon", "2026-12-03")).toBe("soon");
  });
});

describe("contact", () => {
  it("groups a 10-digit number as 5 + 5", () => {
    expect(formatPhone("9876543210")).toBe("98765 43210");
    expect(formatPhone("12345")).toBe("12345");
  });

  it("opens WhatsApp with +91 and a message in Indian date order", () => {
    const link = whatsAppLink("9876543210", {
      from: "MHR",
      to: "Khurda Road Junction Railway Station",
      date: "2026-12-04",
      time: "22:30",
    });
    expect(link.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1])).toBe(
      "Hi, I saw your ride on IITransit from MHR to Khurda Road Junction Railway Station on Fri, 4 Dec at 22:30. Is it still available?",
    );
  });

  it("names the poster, falling back to their email name", () => {
    expect(posterName({ name: "Ananya S.", email: "a@iitbbs.ac.in" })).toBe("Ananya S.");
    expect(posterName({ name: "  ", email: "25cs01019@iitbbs.ac.in" })).toBe("25cs01019");
    expect(posterName({})).toBe("a student");
  });
});

describe("rideLink", () => {
  it("points at Find a ride with the ride's id", () => {
    expect(rideLink("https://iitransit.vercel.app", "abc123")).toBe("https://iitransit.vercel.app/search?id=abc123");
    expect(rideLink("http://localhost:5173", "a b")).toBe("http://localhost:5173/search?id=a%20b");
  });
});

describe("shareText", () => {
  it("names the route by its codes, with the day and time", () => {
    expect(
      shareText({ from: "MHR", to: "Khurda Road Junction Railway Station", date: "2026-12-04", time: "22:30" }, "2026-12-03"),
    ).toBe("IITransit ride: MHR → KUR, Fri, 4 Dec at 22:30.");
    expect(
      shareText({ from: "Biju Patnaik International Airport", to: "RHR", date: "2027-01-02", time: "06:10" }, "2026-12-30"),
    ).toBe("IITransit ride: BBI → RHR, Sat, 2 Jan 2027 at 06:10.");
  });
});
