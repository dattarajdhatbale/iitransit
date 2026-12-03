import { describe, expect, it } from "vitest";
import {
  BOARD_STORAGE_KEY,
  agoText,
  boardFare,
  boardRideFrom,
  boardRows,
  boardVehicle,
  firstName,
  forgetSavedBoard,
  greetingFor,
  nextRideLine,
  readSavedBoard,
  saveBoard,
  updatedAgo,
  type BoardRide,
} from "./homeDisplay";

const NOW = 1_800_000_000; // seconds
const ride = (over: Partial<BoardRide>): BoardRide => ({
  id: "r",
  from: "MHR",
  to: "Khurda Road Junction Railway Station",
  date: "2027-01-15",
  time: "21:40",
  departureSeconds: NOW + 3600,
  vehicleType: "auto",
  totalSeats: 3,
  availableSeats: 2,
  farePerPerson: 250,
  status: "active",
  posterUid: "someone",
  ...over,
});

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

describe("greetingFor", () => {
  it("says morning, afternoon or evening by the hour", () => {
    expect(greetingFor(4)).toBe("Good morning");
    expect(greetingFor(11)).toBe("Good morning");
    expect(greetingFor(12)).toBe("Good afternoon");
    expect(greetingFor(16)).toBe("Good afternoon");
    expect(greetingFor(17)).toBe("Good evening");
    expect(greetingFor(23)).toBe("Good evening");
    expect(greetingFor(2)).toBe("Good evening");
  });
});

describe("firstName", () => {
  it("takes the first word in a friendly case", () => {
    expect(firstName("DATTARAJ DHATBALE")).toBe("Dattaraj");
    expect(firstName("ananya sharma")).toBe("Ananya");
    expect(firstName("  Priya  ")).toBe("Priya");
  });

  it("is empty without a name", () => {
    expect(firstName("")).toBe("");
    expect(firstName(null)).toBe("");
  });
});

describe("nextRideLine", () => {
  const TODAY = "2026-12-03";
  const at = (date: string, time: string, secondsAway: number) => ({
    to: "Khurda Road Junction Railway Station",
    date,
    time,
    departureSeconds: NOW + secondsAway,
  });

  it("counts down in the last hour", () => {
    expect(nextRideLine(at(TODAY, "21:40", 30), NOW, TODAY)).toBe("Your ride to KUR leaves in under a minute.");
    expect(nextRideLine(at(TODAY, "21:40", 25 * 60 + 59), NOW, TODAY)).toBe("Your ride to KUR leaves in 25 min.");
    expect(nextRideLine(at(TODAY, "21:40", 60 * 60), NOW, TODAY)).toBe("Your ride to KUR leaves in 60 min.");
  });

  it("names the day further out", () => {
    expect(nextRideLine(at(TODAY, "21:40", 3 * 3600), NOW, TODAY)).toBe("Your ride to KUR leaves today at 21:40.");
    expect(nextRideLine(at("2026-12-04", "06:10", 9 * 3600), NOW, TODAY)).toBe(
      "Your ride to KUR leaves tomorrow at 06:10.",
    );
    expect(nextRideLine(at("2026-12-05", "16:00", 50 * 3600), NOW, TODAY)).toBe(
      "Your ride to KUR leaves on Sat, 5 Dec at 16:00.",
    );
  });

  it("uses the campus place for rides back to campus", () => {
    expect(nextRideLine({ ...at(TODAY, "21:40", 3 * 3600), to: "MHR" }, NOW, TODAY)).toBe(
      "Your ride to MHR leaves today at 21:40.",
    );
  });
});

describe("boardRideFrom", () => {
  it("copies a ride document into a board row", () => {
    expect(
      boardRideFrom("abc", {
        from: "MHR",
        to: "Khurda Road Junction Railway Station",
        date: "2026-12-03",
        time: "21:40",
        departureAt: { seconds: NOW, nanoseconds: 0 },
        vehicleType: "auto",
        totalSeats: 3,
        availableSeats: 2,
        farePerPerson: 250,
        status: "active",
        postedBy: { uid: "u1", name: "A", email: "a@iitbbs.ac.in" },
        notes: "not copied",
      }),
    ).toEqual({
      id: "abc",
      from: "MHR",
      to: "Khurda Road Junction Railway Station",
      date: "2026-12-03",
      time: "21:40",
      departureSeconds: NOW,
      vehicleType: "auto",
      totalSeats: 3,
      availableSeats: 2,
      farePerPerson: 250,
      status: "active",
      posterUid: "u1",
    });
  });

  it("makes odd documents harmless, and skips ones with no departure time", () => {
    expect(boardRideFrom("x", { departureAt: null })).toBeNull();
    expect(boardRideFrom("x", {})).toBeNull();
    const odd = boardRideFrom("x", { departureAt: { seconds: NOW }, farePerPerson: "250", totalSeats: "3" });
    expect(odd).toMatchObject({ farePerPerson: null, totalSeats: undefined, posterUid: "", status: "" });
  });
});

describe("board columns", () => {
  it("shortens the vehicle", () => {
    expect(["auto", "cab", "car", "other", ""].map(boardVehicle)).toEqual(["Auto", "Cab", "Car", "Other", "Other"]);
  });

  it("shows each person's share", () => {
    expect(boardFare(250, 3)).toBe("₹84");
    expect(boardFare(0, 3)).toBe("Free");
    expect(boardFare(null, 3)).toBe("Discuss");
    expect(boardFare(250, undefined)).toBe("₹250 total");
  });
});

describe("boardRows", () => {
  it("keeps active future rides with seats, soonest first", () => {
    const rows = boardRows(
      [ride({ id: "late", departureSeconds: NOW + 7200 }), ride({ id: "soon", departureSeconds: NOW + 60 })],
      NOW,
      "me",
      6,
    );
    expect(rows.map((r) => r.id)).toEqual(["soon", "late"]);
  });

  it("leaves out full, cancelled, departed and your own rides", () => {
    const rows = boardRows(
      [
        ride({ id: "full", availableSeats: 0 }),
        ride({ id: "cancelled", status: "cancelled" }),
        ride({ id: "gone", departureSeconds: NOW - 1 }),
        ride({ id: "mine", posterUid: "me" }),
        ride({ id: "ok" }),
      ],
      NOW,
      "me",
      6,
    );
    expect(rows.map((r) => r.id)).toEqual(["ok"]);
  });

  it("keeps old rides without seat numbers, and stops at the maximum", () => {
    const many = Array.from({ length: 9 }, (_, i) => ride({ id: `r${i}`, departureSeconds: NOW + i }));
    expect(boardRows(many, NOW, "me", 6)).toHaveLength(6);
    expect(boardRows([ride({ totalSeats: undefined, availableSeats: undefined })], NOW, "me", 6)).toHaveLength(1);
  });
});

describe("saved board", () => {
  const MIN15 = 15 * 60_000;

  it("is reused while younger than its time limit", () => {
    const store = memoryStore();
    saveBoard(store, { savedAt: 1_000_000, rides: [ride({})] });
    expect(readSavedBoard(store, 1_000_000 + MIN15 - 1, MIN15)?.rides).toHaveLength(1);
    expect(readSavedBoard(store, 1_000_000 + MIN15, MIN15)).toBeNull();
  });

  it("ignores broken or missing data, and a save from the future", () => {
    const store = memoryStore();
    expect(readSavedBoard(store, 0, MIN15)).toBeNull();
    store.setItem(BOARD_STORAGE_KEY, "{not json");
    expect(readSavedBoard(store, 0, MIN15)).toBeNull();
    store.setItem(BOARD_STORAGE_KEY, JSON.stringify({ savedAt: "x", rides: [] }));
    expect(readSavedBoard(store, 0, MIN15)).toBeNull();
    saveBoard(store, { savedAt: 10 * MIN15, rides: [] });
    expect(readSavedBoard(store, 0, MIN15)).toBeNull();
  });

  it("can be forgotten, and never throws when storage is unavailable", () => {
    const store = memoryStore();
    saveBoard(store, { savedAt: 1, rides: [] });
    forgetSavedBoard(store);
    expect(store.data.size).toBe(0);
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readSavedBoard(broken, 0, MIN15)).toBeNull();
    expect(() => saveBoard(broken, { savedAt: 0, rides: [] })).not.toThrow();
    expect(() => forgetSavedBoard(broken)).not.toThrow();
    expect(readSavedBoard(null, 0, MIN15)).toBeNull();
  });
});

describe("updatedAgo", () => {
  it("rounds down to whole minutes", () => {
    expect(updatedAgo(0, 59_000)).toBe("Updated just now");
    expect(updatedAgo(0, 60_000)).toBe("Updated 1 min ago");
    expect(updatedAgo(0, 12 * 60_000 + 30_000)).toBe("Updated 12 min ago");
    expect(updatedAgo(10_000, 0)).toBe("Updated just now");
  });
});

describe("agoText", () => {
  it("says just now, minutes, then hours", () => {
    expect(agoText(0, 59_000)).toBe("just now");
    expect(agoText(0, 3 * 60_000)).toBe("3 min ago");
    expect(agoText(0, 59 * 60_000 + 59_000)).toBe("59 min ago");
    expect(agoText(0, 60 * 60_000)).toBe("1 h ago");
    expect(agoText(0, 150 * 60_000)).toBe("2 h ago");
    expect(agoText(5_000, 0)).toBe("just now");
  });
});
