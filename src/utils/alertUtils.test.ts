import { describe, expect, it } from "vitest";
import type { Ride } from "../types";
import { buildAlertId, hasFreeSeats, isRideEligibleForAlert, isSearchResult, locationsMatch, type RideAlert } from "./alertUtils";

const NOW = 1_800_000_000; // seconds

// A ride an hour from now, MHR → Khurda Road, 2 of 3 seats free.
const ride = (over: Record<string, unknown> = {}): Ride =>
  ({
    id: "r1",
    postedBy: { uid: "poster", email: "p@iitbbs.ac.in", name: "Poster" },
    from: "MHR",
    to: "Khurda Road Junction Railway Station",
    date: "2027-01-15",
    time: "22:30",
    departureAt: { seconds: NOW + 3600, nanoseconds: 0 },
    vehicleType: "auto",
    totalSeats: 3,
    availableSeats: 2,
    farePerPerson: 250,
    contact: "9876543210",
    notes: "",
    status: "active",
    createdAt: { seconds: NOW - 60, nanoseconds: 0 },
    ...over,
  }) as unknown as Ride;

const any = { from: "", to: "" };

describe("isSearchResult", () => {
  it("shows an active upcoming ride with free seats", () => {
    expect(isSearchResult(ride(), any, NOW)).toBe(true);
  });

  it("hides full rides, as alerts do", () => {
    expect(isSearchResult(ride({ availableSeats: 0 }), any, NOW)).toBe(false);
  });

  it("hides rides without seat data", () => {
    expect(isSearchResult(ride({ availableSeats: undefined }), any, NOW)).toBe(false);
  });

  it("hides cancelled and departed rides", () => {
    expect(isSearchResult(ride({ status: "cancelled" }), any, NOW)).toBe(false);
    expect(isSearchResult(ride({ departureAt: { seconds: NOW - 1, nanoseconds: 0 } }), any, NOW)).toBe(false);
  });

  it("filters by route, treating all campus spots as one place", () => {
    expect(isSearchResult(ride(), { from: "RHR", to: "" }, NOW)).toBe(true);
    expect(isSearchResult(ride(), { from: "", to: "Khurda Road Junction Railway Station" }, NOW)).toBe(true);
    expect(isSearchResult(ride(), { from: "", to: "Bhubaneswar Railway Station" }, NOW)).toBe(false);
    expect(isSearchResult(ride(), { from: "Biju Patnaik International Airport", to: "" }, NOW)).toBe(false);
  });
});

describe("hasFreeSeats", () => {
  it("is true only with at least one free seat", () => {
    expect(hasFreeSeats(ride())).toBe(true);
    expect(hasFreeSeats(ride({ availableSeats: 0 }))).toBe(false);
  });
});

describe("isRideEligibleForAlert", () => {
  const alert: RideAlert = {
    id: "watcher_2027-01-15_campus_khurda-road-junction-railway-station",
    uid: "watcher",
    date: "2027-01-15",
    from: "BHR",
    to: "Khurda Road Junction Railway Station",
    seenRideIds: [],
  };

  it("matches a ride on the watched date and route", () => {
    expect(isRideEligibleForAlert(ride(), alert, "watcher", NOW)).toBe(true);
  });

  it("ignores full rides, other dates and the watcher's own rides", () => {
    expect(isRideEligibleForAlert(ride({ availableSeats: 0 }), alert, "watcher", NOW)).toBe(false);
    expect(isRideEligibleForAlert(ride({ date: "2027-01-16" }), alert, "watcher", NOW)).toBe(false);
    expect(isRideEligibleForAlert(ride(), alert, "poster", NOW)).toBe(false);
  });
});

describe("locationsMatch and buildAlertId", () => {
  it("treats campus spots as one place but stations as distinct", () => {
    expect(locationsMatch("RHR", "MHR")).toBe(true);
    expect(locationsMatch("Bhubaneswar Railway Station", "Khurda Road Junction Railway Station")).toBe(false);
  });

  it("builds the same id for any campus spot", () => {
    expect(buildAlertId("u", "2027-01-15", "RHR", "Bhubaneswar Railway Station")).toBe(
      buildAlertId("u", "2027-01-15", "MHR", "Bhubaneswar Railway Station")
    );
  });
});
