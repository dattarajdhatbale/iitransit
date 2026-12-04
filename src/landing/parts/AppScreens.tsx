// The app's screens inside the landing page's mock phones, built from the app's own components
// and styles (src/styles/ix.css), so they always match the app and their dates stay current.
//
// Each screen is drawn 375px wide, as on a phone, and scaled down to fit the phone's screen. The
// screen's .ix-mock class keeps the app's wide-screen layouts out of the phone (see ix.css), and
// its ix-scheme-* class picks its colours: "invert" is the opposite of the page's theme (a dark app
// on the light page, a light app at night) and "light" is always the app's light theme.
//
// Everything here is an example: made-up names, an example number, nothing is saved or sent. Only
// the Show contact card is interactive; the rest of each screen is inert (no focus, no clicks).
// Nothing here loads Firebase: RideCard, BoardRow, RoutePicker and DateField are plain components.

import "@fontsource-variable/jetbrains-mono";
import "../../styles/ix.css";
import { useEffect, useRef, type ReactNode } from "react";
import type { Ride, VehicleType } from "../../types";
import { RideCard } from "../../components/RideCard";
import { BoardRow } from "../../components/BoardRow";
import { RoutePicker, type CampusOption } from "../../components/RoutePicker";
import { DateField } from "../../components/DateField";
import { PageHeader } from "../../components/PageHeader";
import { Avatar } from "../../components/Avatar";
import {
  BellIcon,
  ChevronRightIcon,
  EyeIcon,
  MinusIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SunIcon,
} from "../../components/ixIcons";
import { COLLEGE_LOCATIONS } from "../../utils/alertUtils";
import { cn } from "../../utils/cn";
import { fareView, formatRideDay, formatShortDate, placeInfo, seatView } from "../../utils/rideDisplay";
import { greetingFor, nextRideLine, type BoardRide } from "../../utils/homeDisplay";
import { daysFromToday, isoDate } from "./exampleDates";
import { StatusBar, type PhoneTone } from "./Phone";

const BBS = "Bhubaneswar Railway Station";
const KUR = "Khurda Road Junction Railway Station";
const BBI = "Biju Patnaik International Airport";
const ISBT = "Baramunda ISBT (BSABT)";

const SEARCH_CAMPUS: CampusOption[] = [
  { value: "", label: "Anywhere on campus" },
  ...COLLEGE_LOCATIONS.map((l) => ({ value: l, label: l })),
];
const POST_CAMPUS: CampusOption[] = COLLEGE_LOCATIONS.map((l) => ({ value: l, label: l }));

const noop = () => {};
// The decorative cards show the Share button (inert); it never does anything.
const noShare = () => undefined;

// ── Example rides ─────────────────────────────────────────────────────────────

interface Example {
  id: string;
  from: string;
  to: string;
  /** Days from today: 0 is today. Ride cards use 1 or more, so they never show as departed. */
  days: number;
  time: string;
  vehicle: VehicleType;
  total: number;
  free: number;
  fare: number | null;
  notes?: string;
  by?: string;
}

function departure(days: number, time: string): number {
  const date = daysFromToday(days);
  const [h, m] = time.split(":").map(Number);
  date.setHours(h, m, 0, 0);
  return Math.floor(date.getTime() / 1000);
}

function exampleRide(e: Example): Ride {
  return {
    id: `example-${e.id}`,
    postedBy: { uid: `example-${e.id}`, email: "", name: e.by ?? "" },
    from: e.from,
    to: e.to,
    date: isoDate(daysFromToday(e.days)),
    time: e.time,
    departureAt: { seconds: departure(e.days, e.time) } as unknown as Ride["departureAt"],
    vehicleType: e.vehicle,
    totalSeats: e.total,
    availableSeats: e.free,
    farePerPerson: e.fare,
    notes: e.notes ?? "",
    status: "active",
    createdAt: { seconds: 0 } as unknown as Ride["createdAt"],
  };
}

function exampleBoardRide(e: Example): BoardRide {
  return {
    id: `example-${e.id}`,
    from: e.from,
    to: e.to,
    date: isoDate(daysFromToday(e.days)),
    time: e.time,
    departureSeconds: departure(e.days, e.time),
    vehicleType: e.vehicle,
    totalSeats: e.total,
    availableSeats: e.free,
    farePerPerson: e.fare,
    status: "active",
    posterUid: `example-${e.id}`,
  };
}

const today = () => isoDate(daysFromToday(0));

// ── The screen ───────────────────────────────────────────────────────────────

interface AppScreenProps {
  tone: PhoneTone;
  /** The status bar's clock. */
  time: string;
  /** How far the page is scrolled, in the app's pixels (before scaling). */
  scrolled?: number;
  className?: string;
  hidden?: boolean;
  children: ReactNode;
}

// What every example screen takes. hidden: not on show (the pinned How it works phone), so inert.
interface ScreenProps {
  tone: PhoneTone;
  time: string;
  className?: string;
  hidden?: boolean;
}

// One phone screen: the status bar, then the app's page at phone width, scaled to fit.
export function AppScreen({ tone, time, scrolled = 0, className, hidden, children }: AppScreenProps) {
  return (
    <div
      className={cn("lp-screen lp-ix ix-mock", `ix-scheme-${tone}`, className)}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
    >
      <StatusBar time={time} />
      <div className="lp-ix-view">
        <div className="lp-ix-page" style={scrolled ? { marginTop: -scrolled } : undefined}>
          {children}
        </div>
      </div>
    </div>
  );
}

// Parts of a screen that are only there to look at: hidden from screen readers, no focus, no clicks.
function Still({ children }: { children: ReactNode }) {
  return (
    <div className="lp-ix-still" aria-hidden="true" inert>
      {children}
    </div>
  );
}

// The app's top bar on Home, signed in: theme toggle, IITransit, the bell (with new matches) and
// the avatar. `dark` is the theme the toggle shows as chosen; Home is only drawn in the light theme.
function HomeTopBar({ dark }: { dark: boolean }) {
  return (
    <header className="ix-topbar">
      <div className="ix-toggle">
        <button type="button" className="is-sun" aria-pressed={!dark}>
          <SunIcon />
        </button>
        <button type="button" aria-pressed={dark}>
          <MoonIcon />
        </button>
      </div>
      <span className="ix-wordmark">IITransit</span>
      <div className="ix-topbar__right">
        <span className="ix-roundbtn">
          <BellIcon />
          <span className="ix-badge">2</span>
        </span>
        <span className="ix-avatar-btn">
          <Avatar name="Ananya Rao" />
        </span>
      </div>
    </header>
  );
}

// ── Home: signed in, with your next ride and a busy Leaving soon board ───────

const NEXT_RIDE: Example = { id: "next", from: "MHR", to: BBS, days: 1, time: "06:10", vehicle: "cab", total: 4, free: 1, fare: 520 };

// Board rows, relative to the 09:41 on the status bar.
const BOARD: Example[] = [
  { id: "b1", from: "RHR", to: BBS, days: 0, time: "10:05", vehicle: "auto", total: 3, free: 1, fare: 240 },
  { id: "b2", from: "Main Gate", to: BBI, days: 0, time: "11:30", vehicle: "cab", total: 4, free: 2, fare: 600 },
  { id: "b3", from: "BHR", to: KUR, days: 0, time: "13:15", vehicle: "auto", total: 3, free: 2, fare: 210 },
  { id: "b4", from: "MHR", to: ISBT, days: 0, time: "16:40", vehicle: "car", total: 4, free: 3, fare: null },
  { id: "b5", from: BBS, to: "L-Gate", days: 0, time: "19:20", vehicle: "cab", total: 4, free: 1, fare: 480 },
  { id: "b6", from: "RHR", to: KUR, days: 1, time: "05:45", vehicle: "auto", total: 3, free: 2, fare: 270 },
];

// Drawn only with tone "light" (How it works), so its theme toggle shows Light as chosen.
export function HomeScreen({ tone, time, className, hidden }: ScreenProps) {
  const ride = exampleRide(NEXT_RIDE);
  const todayISO = today();
  const hour = Number(time.split(":")[0]);
  const subline = nextRideLine(
    { to: ride.to, date: ride.date, time: ride.time, departureSeconds: ride.departureAt.seconds },
    0, // far enough ahead that the line names the day and time
    todayISO,
  );

  return (
    <AppScreen tone={tone} time={time} className={className} hidden={hidden}>
      <Still>
        <div className="ix-page ix-home">
          <HomeTopBar dark={false} />
          <div className="ix-home__hero">
            <div className="ix-home__greet">
              <h1>{greetingFor(hour)}, Ananya</h1>
              <p>{subline}</p>
            </div>
            <div className="ix-next ix-next--link">
              <span className="ix-next__label">
                YOUR NEXT RIDE
                <span className="ix-next__more">
                  Your rides
                  <ChevronRightIcon size={15} />
                </span>
              </span>
              <RideCard ride={ride} dark={false} showActions compact demo />
            </div>
            <div className="ix-home__actions">
              <span className="ix-btn ix-btn--primary">
                <PlusIcon />
                Post a ride
              </span>
              <span className="ix-btn ix-btn--outline ix-btn--card">
                <SearchIcon />
                Find a ride
              </span>
            </div>
          </div>

          <section className="ix-board">
            <div className="ix-board__head">
              <span className="ix-board__title">LEAVING SOON</span>
              <span className="ix-board__count">
                <span className="ix-board__dot" />
                Next {BOARD.length} with seats
              </span>
            </div>
            <div className="ix-board__table">
              <div className="ix-board__cols">
                <span>WHEN</span>
                <span>TO</span>
                <span>FROM</span>
                <span className="ix-board__vehicle">VEHICLE</span>
                <span className="ix-board__seats">SEATS</span>
                <span className="ix-board__each">EACH</span>
              </div>
              <ul className="ix-board__rows">
                {BOARD.map((e) => (
                  <BoardRow key={e.id} ride={exampleBoardRide(e)} todayISO={todayISO} onOpen={noop} />
                ))}
              </ul>
            </div>
            <div className="ix-board__foot">
              <span className="ix-board__updated">Updated just now</span>
              <span className="ix-board__all">
                Search all rides <span>→</span>
              </span>
            </div>
          </section>
        </div>
      </Still>
    </AppScreen>
  );
}

// ── Find a ride ──────────────────────────────────────────────────────────────

interface SearchFormProps {
  idPrefix: string;
  campus: string;
  hub: string;
  days: number;
}

// The search form, filled in, with the page header above it.
function SearchTop({ idPrefix, campus, hub, days }: SearchFormProps) {
  return (
    <>
      <PageHeader title="Find a ride" onBack={noop} />
      <form className="ix-panel" onSubmit={(e) => e.preventDefault()}>
        <RoutePicker
          idPrefix={idPrefix}
          campusOptions={SEARCH_CAMPUS}
          campus={campus}
          onCampusChange={noop}
          hub={hub}
          onHubChange={noop}
          hubToCampus={false}
          onSwap={noop}
        />
        <div className="ix-indent">
          <span />
          <DateField label="DATE" name={`${idPrefix}-date`} value={isoDate(daysFromToday(days))} onChange={noop} />
        </div>
        <span className="ix-btn ix-btn--primary ix-btn--block">
          <SearchIcon />
          Search rides
        </span>
      </form>
    </>
  );
}

function ResultsHead({ count, campus, hub, days }: { count: number; campus: string; hub: string; days: number }) {
  const route = `${campus ? placeInfo(campus).code : "Campus"} → ${placeInfo(hub).code}`;
  return (
    <>
      <div className="ix-results__head">
        <h2>
          {count} {count === 1 ? "ride" : "rides"}
        </h2>
        <span className="ix-results__sub">
          {route} · {formatRideDay(isoDate(daysFromToday(days)), today())}
        </span>
      </div>
      <div className="ix-watch">
        <span className="ix-watch__icon">
          <BellIcon size={17} />
        </span>
        <p className="ix-watch__text">Get notified when a new ride matches this search.</p>
        <span className="ix-btn ix-btn--outline">Watch this search</span>
      </div>
    </>
  );
}

// Section 1: tomorrow morning's rides to the station, scrolled down to the results.
const MORNING: Example[] = [
  { id: "m1", from: "RHR", to: BBS, days: 1, time: "06:10", vehicle: "cab", total: 3, free: 2, fare: 420, notes: "2 bags, can fit one more", by: "Aarav Mehta" },
  { id: "m2", from: "MHR", to: BBS, days: 1, time: "06:30", vehicle: "auto", total: 3, free: 1, fare: 300, by: "Ishita Sahu" },
  { id: "m3", from: "BHR", to: BBS, days: 1, time: "07:15", vehicle: "car", total: 4, free: 3, fare: null, by: "Kabir Nanda" },
];

export function FindScreen({ tone, time, className, hidden }: ScreenProps) {
  return (
    <AppScreen tone={tone} time={time} scrolled={372} className={className} hidden={hidden}>
      <Still>
        <div className="ix-page">
          <SearchTop idPrefix="lp-find" campus="" hub={BBS} days={1} />
          <section className="ix-results">
            <ResultsHead count={MORNING.length} campus="" hub={BBS} days={1} />
            <div className="ix-cards">
              {MORNING.map((e) => (
                <RideCard key={e.id} ride={exampleRide(e)} dark={false} onShare={noShare} onRevealContact={revealExample} demo />
              ))}
            </div>
          </section>
        </div>
      </Still>
    </AppScreen>
  );
}

// The example number every demo card shows. WhatsApp on a demo card is a label, never a link.
const EXAMPLE_NUMBER = "9876543210";
function revealExample(): Promise<string> {
  return new Promise((resolve) => window.setTimeout(() => resolve(EXAMPLE_NUMBER), 350));
}

// How it works, step 3: one ride, and its Show contact works (the only live part of any screen).
const TRAIN: Example = {
  id: "train",
  from: "MHR",
  to: KUR,
  days: 4,
  time: "22:30",
  vehicle: "auto",
  total: 3,
  free: 2,
  fare: 250,
  notes: "Puri SNSI SF Express 20857, 2 bags",
  by: "Rohan Das",
};

export function CardDemoScreen({ tone, time, className, hidden, onReveal }: ScreenProps & { onReveal: () => void }) {
  // The card can go (How it works switching layout) while the number "loads"; only a card that is
  // still there updates the hint below the phone.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const reveal = async () => {
    const number = await revealExample();
    if (mounted.current) onReveal();
    return number;
  };
  return (
    <AppScreen tone={tone} time={time} scrolled={150} className={className} hidden={hidden}>
      <div className="ix-page">
        <Still>
          <SearchTop idPrefix="lp-card" campus="MHR" hub={KUR} days={TRAIN.days} />
        </Still>
        <section className="ix-results">
          <Still>
            <ResultsHead count={1} campus="MHR" hub={KUR} days={TRAIN.days} />
          </Still>
          <div className="ix-cards">
            <RideCard ride={exampleRide(TRAIN)} dark={false} onRevealContact={reveal} demo />
          </div>
        </section>
      </div>
    </AppScreen>
  );
}

// Section 4: a search nobody has posted yet, scrolled down to "No rides found".
export function EmptySearchScreen({ tone, time, className, hidden, days }: ScreenProps & { days: number }) {
  const date = isoDate(daysFromToday(days));
  const todayISO = today();
  const day = formatRideDay(date, todayISO);
  const inSentence = day === "Today" || day === "Tomorrow" ? day.toLowerCase() : day;
  return (
    <AppScreen tone={tone} time={time} scrolled={300} className={className} hidden={hidden}>
      <Still>
        <div className="ix-page">
          <SearchTop idPrefix="lp-empty" campus="MHR" hub={KUR} days={days} />
          <section className="ix-results">
            <div className="ix-empty">
              <span className="ix-empty__icon">
                <SearchIcon size={22} />
              </span>
              <h2>No rides found</h2>
              <p>
                No one has posted MHR → KUR for {inSentence} yet. Post it yourself, or watch it and we’ll show you when
                someone does.
              </p>
              <div className="ix-empty__actions">
                <span className="ix-btn ix-btn--primary">
                  <PlusIcon />
                  Post a ride for {formatShortDate(date, todayISO)}
                </span>
                <span className="ix-btn ix-btn--outline">
                  <BellIcon size={16} />
                  Watch this search
                </span>
              </div>
            </div>
          </section>
        </div>
      </Still>
    </AppScreen>
  );
}

// ── Post a ride, filled in ───────────────────────────────────────────────────

const VEHICLES: { value: VehicleType; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "cab", label: "Cab" },
  { value: "car", label: "Car" },
  { value: "other", label: "Other" },
];

function Counter({ name, hint, value, min, max }: { name: string; hint: string; value: number; min: number; max: number }) {
  return (
    <div className="ix-counter">
      <span>
        <span className="ix-counter__name">{name}</span>
        <span className="ix-counter__hint" style={{ display: "block" }}>
          {hint}
        </span>
      </span>
      <div className="ix-counter__row">
        <button type="button" className="ix-step" disabled={value <= min}>
          <MinusIcon />
        </button>
        <output>{value}</output>
        <button type="button" className="ix-step" disabled={value >= max}>
          <PlusIcon />
        </button>
      </div>
    </div>
  );
}

export function PostScreen({ tone, time, className, hidden }: ScreenProps) {
  const days = 5;
  const total = 4;
  const fare = 800;
  const split = fareView(fare, total);
  return (
    <AppScreen tone={tone} time={time} className={className} hidden={hidden}>
      <Still>
        <div className="ix-page">
          <PageHeader title="Post a ride" onBack={noop} />
          <form className="ix-post" onSubmit={(e) => e.preventDefault()}>
            <div className="ix-post__col">
              <section className="ix-panel">
                <RoutePicker
                  idPrefix="lp-post"
                  campusOptions={POST_CAMPUS}
                  campusPlaceholder="Choose a campus place"
                  campus="BHR"
                  onCampusChange={noop}
                  hub={BBI}
                  onHubChange={noop}
                  hubToCampus={false}
                  onSwap={noop}
                />
                <div className="ix-indent">
                  <span />
                  <div className="ix-pair">
                    <DateField label="DATE" name="lp-post-date" value={isoDate(daysFromToday(days))} onChange={noop} />
                    <DateField label="TIME" name="lp-post-time" kind="time" value="14:30" onChange={noop} />
                  </div>
                </div>
              </section>
              <div className="ix-group">
                <span className="ix-label">VEHICLE</span>
                <div className="ix-seg">
                  {VEHICLES.map((v) => (
                    <button key={v.value} type="button" aria-pressed={v.value === "cab"}>
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="ix-counters">
                <Counter name="Total seats" hint="Including you" value={total} min={1} max={6} />
                <Counter name="Available seats" hint="Still free for others" value={3} min={0} max={total} />
              </div>
            </div>
            <div className="ix-post__col">
              <section className="ix-panel">
                <div className="ix-group">
                  <span className="ix-label">TOTAL FARE (₹) · OPTIONAL</span>
                  <div className="ix-input">
                    <span className="ix-input__affix ix-input__affix--big">₹</span>
                    <input name="lp-post-fare" type="text" value={String(fare)} readOnly />
                    <span className="ix-input__affix">total</span>
                  </div>
                  <div className="ix-split">
                    <span>Split {total} ways</span>
                    <strong>{split.each}</strong>
                  </div>
                </div>
              </section>
            </div>
          </form>
        </div>
      </Still>
    </AppScreen>
  );
}

// ── A ticket's seats, for the "Keep your seats right" tile ───────────────────

// The seat stepper and the reminder from your own ride's ticket. Colours follow the page's theme.
export function SeatsDemo({ free, total, viewers }: { free: number; total: number; viewers: number }) {
  const seats = seatView({ totalSeats: total, availableSeats: free });
  return (
    <div className="lp-seatsdemo ix-mock">
      <div className="lp-seatsdemo__card">
        <span className="lp-seatsdemo__label">{seats.text}</span>
        <div className="ix-stepper">
          <span className="ix-step">
            <MinusIcon />
          </span>
          <span className="ix-stepper__value">
            <strong>{free}</strong>
            <span>{free === 1 ? "seat" : "seats"}</span>
          </span>
          <span className="ix-step">
            <PlusIcon />
          </span>
        </div>
        <div className="ix-nudge lp-nudge">
          <EyeIcon />
          <span>
            {viewers} students have viewed your number. Set seats to 0 when you’re full to stop messages.
          </span>
        </div>
      </div>
    </div>
  );
}
