// ─────────────────────────────────────────────────────────────────────────────
// src/pages/PostRidePage.tsx
//
// Post a ride: route, date and time, vehicle, seats, fare (optional, with the split per person),
// your WhatsApp number and notes, then a "Ride posted" card with Share and View my rides.
// State and handlers come from useApp() (src/app/useAppState.tsx). The form still submits the
// same fields to handlePostRide as before the redesign.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState, type FormEvent } from "react";
import { COLLEGE_LOCATIONS, TRANSIT_LOCATIONS } from "../utils/alertUtils";
import type { Ride, VehicleType } from "../types";
import { sanitizeDigits } from "../utils/profileUtils";
import { fareView, formatRideDay, placeInfo, rideLink } from "../utils/rideDisplay";
import { TopBar } from "../components/TopBar";
import { PageHeader } from "../components/PageHeader";
import { Footer } from "../components/Footer";
import { RoutePicker, type CampusOption } from "../components/RoutePicker";
import { DateField } from "../components/DateField";
import { RideCard } from "../components/RideCard";
import { CheckIcon, MinusIcon, PlusIcon, ShareIcon } from "../components/ixIcons";
import { useApp } from "../app/AppContext";

const CAMPUS_OPTIONS: CampusOption[] = COLLEGE_LOCATIONS.map((l) => ({ value: l, label: l }));
const HUBS = TRANSIT_LOCATIONS as readonly string[];
const DEFAULT_HUB: string = HUBS.find((l) => l === "Khurda Road Junction Railway Station") ?? HUBS[0];

const VEHICLES: { value: VehicleType; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "cab", label: "Cab" },
  { value: "car", label: "Car" },
  { value: "other", label: "Other" },
];

const MAX_SEATS = 10;
const START = { total: 3, free: 2 };

export function PostRidePage() {
  const {
    navigate,
    isDark,
    handlePostRide,
    postPrefill,
    postDate,
    todayISO,
    setPostDate,
    postTime,
    minPostTime,
    setPostTime,
    userProfile,
    profileStatus,
    isPosting,
    postMessage,
    lastPostedRide,
    setLastPostedRide,
    handleShareRide,
    currentUser,
  } = useApp();

  const [campus, setCampus] = useState("");
  const [hub, setHub] = useState<string>(DEFAULT_HUB);
  const [hubToCampus, setHubToCampus] = useState(false);
  const [vehicle, setVehicle] = useState<VehicleType | "">("");
  const [total, setTotal] = useState(START.total);
  const [free, setFree] = useState(START.free);
  const [fare, setFare] = useState("");
  const [formError, setFormError] = useState("");
  // "Ride posted" → Share: "copied" briefly after the link was copied, "failed" if that didn't work.
  const [shareState, setShareState] = useState<"copied" | "failed" | null>(null);
  const shareTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(shareTimer.current), []);
  useEffect(() => setShareState(null), [lastPostedRide?.id]);
  const doneRef = useRef<HTMLElement | null>(null);

  // "Post a ride for …" from an empty search fills in the route and the date.
  useEffect(() => {
    if (!postPrefill) return;
    const { from, to } = postPrefill;
    if (HUBS.includes(from)) {
      setHubToCampus(true);
      setHub(from);
      setCampus((COLLEGE_LOCATIONS as readonly string[]).includes(to) ? to : "");
    } else {
      setHubToCampus(false);
      setCampus((COLLEGE_LOCATIONS as readonly string[]).includes(from) ? from : "");
      if (HUBS.includes(to)) setHub(to);
    }
  }, [postPrefill]);

  // After a successful post the app clears the date and time; start the rest afresh too.
  useEffect(() => {
    if (!lastPostedRide) return;
    setCampus("");
    setHub(DEFAULT_HUB);
    setHubToCampus(false);
    setVehicle("");
    setTotal(START.total);
    setFree(START.free);
    setFare("");
    setFormError("");
    doneRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [lastPostedRide]);

  const from = hubToCampus ? hub : campus;
  const to = hubToCampus ? campus : hub;
  const fareNumber = fare.trim() === "" ? null : Number(fare);
  const split = fareView(fareNumber, total);
  const campusCode = campus ? placeInfo(campus).code : "Campus";
  const hubCode = placeInfo(hub).code;
  const routeText = hubToCampus ? `${hubCode} → ${campusCode}` : `${campusCode} → ${hubCode}`;
  const whenText = postDate ? `${formatRideDay(postDate, todayISO)}${postTime ? ` ${postTime}` : ""}` : "";
  const summary = [routeText, whenText, split.each].filter(Boolean).join(" · ");

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!vehicle) {
      e.preventDefault();
      setFormError("Choose a vehicle: Auto, Cab, Car or Other.");
      return;
    }
    setFormError("");
    void handlePostRide(e);
  };

  // What other students will see (wide screens), once there's enough to show.
  const preview: Ride | null =
    campus && postDate && postTime
      ? ({
          id: "preview",
          postedBy: {
            uid: "preview",
            email: currentUser?.email ?? "",
            name: currentUser?.displayName ?? "",
          },
          from,
          to,
          date: postDate,
          time: postTime,
          departureAt: { seconds: Math.floor(new Date(`${postDate}T${postTime}`).getTime() / 1000) },
          vehicleType: vehicle || "other",
          totalSeats: total,
          availableSeats: free,
          farePerPerson: fareNumber,
          notes: "",
          status: "active",
          createdAt: { seconds: 0 },
        } as unknown as Ride)
      : null;

  const failed = Boolean(postMessage) && !postMessage.startsWith("Ride posted");

  const counter = (
    name: string,
    hint: string,
    value: number,
    min: number,
    max: number,
    set: (n: number) => void,
    field: string,
  ) => (
    <div className="ix-counter" role="group" aria-label={name}>
      <span>
        <span className="ix-counter__name">{name}</span>
        <span className="ix-counter__hint" style={{ display: "block" }}>
          {hint}
        </span>
      </span>
      <div className="ix-counter__row">
        <button
          type="button"
          className="ix-step"
          aria-label={`Fewer ${name.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => set(Math.max(min, value - 1))}
        >
          <MinusIcon />
        </button>
        <output aria-live="polite">{value}</output>
        <button
          type="button"
          className="ix-step"
          aria-label={`More ${name.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => set(Math.min(max, value + 1))}
        >
          <PlusIcon />
        </button>
      </div>
      <input type="hidden" name={field} value={value} />
    </div>
  );

  const routeBlock = (
    <RoutePicker
      idPrefix="post"
      campusOptions={CAMPUS_OPTIONS}
      campusPlaceholder="Choose a campus place"
      campus={campus}
      onCampusChange={setCampus}
      hub={hub}
      onHubChange={setHub}
      hubToCampus={hubToCampus}
      onSwap={() => setHubToCampus((v) => !v)}
    />
  );

  const whenBlock = (
    <div className="ix-indent">
      <span aria-hidden="true" />
      <div className="ix-pair">
      <DateField label="DATE" name="date" value={postDate} min={todayISO} onChange={setPostDate} required />
      <DateField
        label="TIME"
        name="time"
        kind="time"
        value={postTime}
        min={minPostTime}
        onChange={setPostTime}
        required
        placeholder="Choose"
      />
      </div>
    </div>
  );

  const vehicleBlock = (
    <div className="ix-group">
      <span className="ix-label" id="post-vehicle">
        VEHICLE
      </span>
      <div className="ix-seg" role="group" aria-labelledby="post-vehicle">
        {VEHICLES.map((v) => (
          <button
            key={v.value}
            type="button"
            aria-pressed={vehicle === v.value}
            onClick={() => {
              setVehicle(v.value);
              setFormError("");
            }}
          >
            {v.label}
          </button>
        ))}
      </div>
      <input type="hidden" name="vehicleType" value={vehicle} />
    </div>
  );

  const seatsBlock = (
    <div className="ix-counters">
      {counter(
        "Total seats",
        "Including you",
        total,
        1,
        MAX_SEATS,
        (n) => {
          setTotal(n);
          setFree((f) => Math.min(f, n));
        },
        "totalSeats",
      )}
      {counter("Available seats", "Still free for others", free, 0, total, setFree, "availableSeats")}
    </div>
  );

  const fareBlock = (
    <div className="ix-group">
      <label className="ix-label" htmlFor="post-fare">
        TOTAL FARE (₹) · OPTIONAL
      </label>
      <div className="ix-input">
        <span className="ix-input__affix ix-input__affix--big" aria-hidden="true">
          ₹
        </span>
        <input
          id="post-fare"
          name="farePerPerson"
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          step={1}
          value={fare}
          placeholder="Leave empty to agree later"
          onChange={(e) => setFare(e.target.value)}
        />
        <span className="ix-input__affix">total</span>
      </div>
      <div className="ix-split" aria-live="polite">
        <span>
          {fareNumber === null
            ? "No fare yet. You can agree it on WhatsApp."
            : fareNumber === 0
              ? "Free ride"
              : total > 1
                ? `Split ${total} ways`
                : "Just you"}
        </span>
        <strong>{split.each}</strong>
      </div>
    </div>
  );

  const contactBlock = (
    <div className="ix-group">
      <label className="ix-label" htmlFor="post-contact">
        CONTACT NUMBER (WHATSAPP)
      </label>
      <div className="ix-input ix-input--mono">
        <span className="ix-input__affix" aria-hidden="true">
          +91
        </span>
        <input
          key={userProfile?.contact ?? "no-contact"}
          id="post-contact"
          name="contact"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required
          defaultValue={userProfile?.contact ?? ""}
          placeholder="98765 43210"
          pattern="[6-9][0-9]{9}"
          title="Enter a valid 10-digit Indian mobile number"
          onInput={(e) => {
            e.currentTarget.value = sanitizeDigits(e.currentTarget.value);
          }}
        />
      </div>
      {profileStatus === "ready" && !userProfile?.contact && (
        <label className="ix-check">
          <input type="checkbox" name="saveContact" defaultChecked />
          Save this number to my profile
        </label>
      )}
      <p className="ix-hint">Only shown to students who tap Show contact on your ride.</p>
    </div>
  );

  const notesBlock = (
    <div className="ix-group">
      <label className="ix-label" htmlFor="post-notes">
        NOTES (OPTIONAL)
      </label>
      <textarea
        id="post-notes"
        name="notes"
        rows={3}
        maxLength={1000}
        className="ix-textarea"
        placeholder="Any notes? e.g. Flexible by 15 min, have luggage, only for female students, train details…"
      />
    </div>
  );

  const submitBlock = (
    <>
      {(formError || failed) && (
        <p role="alert" className="ix-error">
          {formError || postMessage}
        </p>
      )}
      <button type="submit" className="ix-submit" disabled={isPosting}>
        <span className="ix-submit__main">{isPosting ? "Posting…" : "Post ride"}</span>
        {!isPosting && summary && <span className="ix-submit__sub">{summary}</span>}
      </button>
      {lastPostedRide && (
        <section className="ix-done" role="status" ref={doneRef}>
          <div className="ix-done__head">
            <span className="ix-done__icon" aria-hidden="true">
              <CheckIcon />
            </span>
            <div>
              <h2>Ride posted</h2>
              <p>Others can now find it and contact you.</p>
            </div>
          </div>
          <div className="ix-done__actions">
            <button
              type="button"
              className="ix-btn ix-btn--outline"
              onClick={async () => {
                window.clearTimeout(shareTimer.current);
                setShareState(null);
                const result = await handleShareRide(lastPostedRide);
                if (result === "copied") {
                  setShareState("copied");
                  shareTimer.current = window.setTimeout(() => setShareState(null), 2500);
                } else if (result === "failed") {
                  setShareState("failed");
                }
              }}
            >
              {shareState === "copied" ? <CheckIcon size={16} /> : <ShareIcon size={16} />}
              <span role="status">{shareState === "copied" ? "Link copied" : "Share ride"}</span>
            </button>
            <button type="button" className="ix-btn ix-btn--primary" onClick={() => navigate("/profile")}>
              View my rides
            </button>
          </div>
          {shareState === "failed" && (
            <p role="alert" className="ix-error">
              Couldn't share or copy. Copy this link:{" "}
              <span className="ix-copytext">{rideLink(window.location.origin, lastPostedRide.id)}</span>
            </p>
          )}
          <button type="button" className="ix-link" onClick={() => setLastPostedRide(null)}>
            Post another ride
          </button>
        </section>
      )}
    </>
  );

  return (
    <section className="ix-page animate-rise">
      <TopBar wideOnly />
      <PageHeader title="Post a ride" onBack={() => navigate("/app")} />

      <form className="ix-post" onSubmit={onSubmit} aria-label="Post a ride">
        <input type="hidden" name="from" value={from} />
        <input type="hidden" name="to" value={to} />

        <div className="ix-post__col">
          <section className="ix-panel" aria-label="Where and when">
            <h2 className="ix-post__sub">Where and when</h2>
            {routeBlock}
            {whenBlock}
          </section>
          {vehicleBlock}
          {seatsBlock}
        </div>

        <div className="ix-post__col">
          <section className="ix-panel" aria-label="Fare and contact">
            <h2 className="ix-post__sub">Fare and contact</h2>
            {fareBlock}
            {contactBlock}
            {notesBlock}
          </section>
          {preview && (
            <section className="ix-post__preview" aria-label="Preview">
              <h2 className="ix-section-label">HOW STUDENTS WILL SEE IT</h2>
              <RideCard ride={preview} dark={isDark} />
            </section>
          )}
          {submitBlock}
        </div>
      </form>
      <Footer wideOnly />
    </section>
  );
}
