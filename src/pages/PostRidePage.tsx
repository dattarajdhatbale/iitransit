// ─────────────────────────────────────────────────────────────────────────────
// src/pages/PostRidePage.tsx
//
// Post a Ride form.
// State and handlers come from useApp() (src/app/useAppState.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import { ChevronDownIcon, SpinnerIcon } from "../components/icons";
import { COLLEGE_LOCATIONS, TRANSIT_LOCATIONS } from "../utils/alertUtils";
import type { VehicleType } from "../types";
import { cn } from "../utils/cn";
import { sanitizeDigits } from "../utils/profileUtils";
import { ALL_LOCATIONS, VEHICLE_LABELS } from "../constants";
import { BackButton } from "../components/BackButton";
import { useApp } from "../app/AppContext";

export function PostRidePage() {
  const {
    navigate,
    isDark,
    cardBg,
    heading,
    handlePostRide,
    postPrefill,
    setPostFrom,
    postFrom,
    postDate,
    todayISO,
    setPostDate,
    postTime,
    minPostTime,
    setPostTime,
    userProfile,
    profileStatus,
    muted,
    isPosting,
    btnMain,
    postMessage,
  } = useApp();

  return (
    <section className="mx-auto flex min-h-[85vh] w-full max-w-4xl animate-rise flex-col">
      <BackButton onClick={() => navigate("/app")} dark={isDark} />
      <div className={cn("mx-auto w-full max-w-2xl rounded-3xl p-8 shadow-xl md:p-10", cardBg)}>
        <h2 className={cn("mb-7 text-center text-3xl md:text-4xl font-bold", heading)}>Post a Ride</h2>

        <form className="space-y-4" onSubmit={handlePostRide}>
          {/* ── From ── */}
          <div className="relative w-full">
            <select
              key={`from-${postPrefill?.nonce ?? 0}`}
              name="from"
              required
              defaultValue={postPrefill?.from ?? ""}
              className="field-input !pr-12 appearance-none w-full"
              onChange={e => { setPostFrom(e.target.value); }}
            >
              <option value="" disabled>Select departure location</option>
              <optgroup label="Campus">
                {COLLEGE_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </optgroup>
              <optgroup label="Transit Hubs">
                {TRANSIT_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </optgroup>
            </select>
            <ChevronDownIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          </div>

          {/* ── To ── */}
          <div className="relative w-full">
            <select
              key={`to-${postPrefill?.nonce ?? 0}-${postFrom}`}
              name="to"
              required
              defaultValue={postPrefill && postFrom === postPrefill.from ? postPrefill.to : ""}
              className="field-input !pr-12 appearance-none w-full"
            >
              <option value="" disabled>Select destination</option>
              {(COLLEGE_LOCATIONS.includes(postFrom as any)
                ? TRANSIT_LOCATIONS
                : postFrom !== ""
                  ? COLLEGE_LOCATIONS
                  : ALL_LOCATIONS
              ).map(l => <option key={l} value={l}>{l}</option>)}
            </select>
            <ChevronDownIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          </div>

          {/* ── Date ── */}
          <div className="relative w-full field-input flex items-center justify-start overflow-hidden focus-within:ring-2 focus-within:ring-[#8B5CF6]/50">
            <span className={postDate ? "text-current" : "text-slate-400 pointer-events-none"}>
              {postDate || "Departure Date"}
            </span>
            <input
              key={`date-${postPrefill?.nonce ?? 0}`}
              name="date"
              type="date"
              defaultValue={postPrefill?.date ?? ""}
              min={todayISO}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // Ignore unsupported browsers
                }
              }}
              onChange={(e) => setPostDate(e.target.value)}
              required
            />
          </div>

          {/* ── Time — specific departure time ── */}
          <div className="relative w-full field-input flex items-center justify-start overflow-hidden focus-within:ring-2 focus-within:ring-[#8B5CF6]/50">
            <span className={postTime ? "text-current" : "text-slate-400 pointer-events-none"}>
              {postTime || "Departure Time"}
            </span>
            <input
              name="time"
              type="time"
              min={minPostTime}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // Ignore unsupported browsers
                }
              }}
              onChange={(e) => setPostTime(e.target.value)}
              required
            />
          </div>

          {/* ── Vehicle type ── */}
          <div className="relative w-full">
            <select name="vehicleType" required defaultValue="" className="field-input !pr-12 appearance-none w-full">
              <option value="" disabled>Select vehicle type</option>
              {(Object.entries(VEHICLE_LABELS) as [VehicleType, string][]).map(
                ([val, label]) => <option key={val} value={val}>{label}</option>
              )}
            </select>
            <ChevronDownIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          </div>

          {/* ── Seats ── */}
          <div className="flex gap-4">
            <input
              name="totalSeats" type="number" min="1" required
              placeholder="Total seats"
              className="field-input w-1/2"
            />
            <input
              name="availableSeats" type="number" min="0" required
              placeholder="Available seats"
              className="field-input w-1/2"
            />
          </div>

          {/* ── Fare per person ── */}
          <input
            name="farePerPerson" type="number" min="0" required
            placeholder="Total fare (₹)"
            className="field-input"
          />

          {/* ── Contact ── */}
          <input
            key={userProfile?.contact ?? "no-contact"}
            name="contact"
            type="tel"
            inputMode="numeric"
            required
            defaultValue={userProfile?.contact ?? ""}
            placeholder="WhatsApp / phone number"
            className="field-input"
            pattern="[6-9][0-9]{9}"
            title="Enter a valid 10-digit Indian mobile number"
            onInput={(e) => {
              e.currentTarget.value = sanitizeDigits(e.currentTarget.value);
            }}
          />

          {profileStatus === "ready" && !userProfile?.contact && (
            <label className={cn("flex items-center gap-2 text-sm cursor-pointer select-none", muted)}>
              <input
                type="checkbox"
                name="saveContact"
                defaultChecked
                className="rounded accent-[#8B5CF6]"
              />
              <span>Save this number for next time</span>
            </label>
          )}

          {/* ── Notes ── */}
          <textarea
            name="notes"
            rows={3}
            placeholder="Any notes? e.g. Flexible by 15 min, Have luggage, Only for female students, Train details..."
            className="field-input resize-none"
          />

          <button
            type="submit"
            disabled={isPosting}
            className={cn(
              "w-full rounded-full px-7 py-4 text-xl font-semibold transition-all",
              btnMain,
              isPosting
                ? "opacity-60 cursor-not-allowed"
                : "hover:-translate-y-0.5",
            )}
          >
            {isPosting ? (
              <span className="inline-flex items-center justify-center gap-2">
                <SpinnerIcon className="h-5 w-5 animate-spin" />
                Posting…
              </span>
            ) : "Post Ride"}
          </button>

        </form>

        {postMessage && (
          <div className="mt-5 text-center">
            <p
              className={cn(
                "text-lg font-medium",
                postMessage.startsWith("Ride posted")
                  ? "text-emerald-500"
                  : "text-red-500"
              )}
            >
              {postMessage}
            </p>
            {postMessage.startsWith("Ride posted") && (
              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="mt-2 inline-block text-sm font-semibold underline hover:opacity-80 transition-opacity"
              >
                View in your profile
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
