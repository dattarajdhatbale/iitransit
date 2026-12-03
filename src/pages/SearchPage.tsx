// ─────────────────────────────────────────────────────────────────────────────
// src/pages/SearchPage.tsx
//
// Find a ride: the route picker and date, the results (6 a page), watching a search, the
// "no rides" card, and a ride opened from a shared link.
// State and handlers come from useApp() (src/app/useAppState.tsx). The form still submits
// from / to / date fields to handleSearchRide, exactly as before the redesign.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { COLLEGE_LOCATIONS, TRANSIT_LOCATIONS, buildAlertId, MAX_ALERTS } from "../utils/alertUtils";
import { formatRideDay, formatShortDate, placeInfo } from "../utils/rideDisplay";
import { RideCard } from "../components/RideCard";
import { TopBar } from "../components/TopBar";
import { PageHeader } from "../components/PageHeader";
import { Footer } from "../components/Footer";
import { RoutePicker, type CampusOption } from "../components/RoutePicker";
import { DateField } from "../components/DateField";
import { Pager } from "../components/Pager";
import { BellIcon, PlusIcon, SearchIcon } from "../components/ixIcons";
import { SEARCH_PAGE_SIZE } from "../constants";
import { useApp } from "../app/AppContext";

const CAMPUS_OPTIONS: CampusOption[] = [
  { value: "", label: "Anywhere on campus" },
  ...COLLEGE_LOCATIONS.map((l) => ({ value: l, label: l })),
];

// The station picked when the page opens. Chosen by name, not by list position.
const DEFAULT_HUB: string =
  TRANSIT_LOCATIONS.find((l) => l === "Khurda Road Junction Railway Station") ?? TRANSIT_LOCATIONS[0];

// "Campus → KUR"
function describeRoute(c: { from: string; to: string }): string {
  const end = (place: string) => (place ? placeInfo(place).code : "Campus");
  return `${end(c.from)} → ${end(c.to)}`;
}

// "Campus → KUR · Tomorrow"
function describeSearch(c: { date: string; from: string; to: string }, todayISO: string): string {
  return `${describeRoute(c)} · ${formatRideDay(c.date, todayISO)}`;
}

// "today", "tomorrow" or "Fri, 4 Dec", for use inside a sentence
function dayInSentence(date: string, todayISO: string): string {
  const day = formatRideDay(date, todayISO);
  return day === "Today" || day === "Tomorrow" ? day.toLowerCase() : day;
}

export function SearchPage() {
  const {
    navigate,
    isDark,
    sharedRideError,
    sharedRide,
    handleShareRide,
    handleRevealContact,
    handleSearchRide,
    searchDate,
    todayISO,
    setSearchDate,
    isSearching,
    searchMessage,
    searchResults,
    emptySearch,
    currentUser,
    alerts,
    handleWatchSearch,
    alertsLoaded,
    alertsError,
    fetchAlertsData,
    alertsLoading,
    creatingAlert,
    handleEmptySearchPost,
    watchMessage,
    searchCriteria,
    paginatedSearchResults,
    safeSearchPage,
    totalSearchPages,
    setSearchPage,
  } = useApp();

  // A ride opened from Home's "Leaving soon" board says so; one from a shared link is "Shared with you".
  const location = useLocation();
  const fromBoard = (location.state as { from?: string } | null)?.from === "leaving-soon";

  const [campus, setCampus] = useState("");
  const [hub, setHub] = useState<string>(DEFAULT_HUB);
  const [hubToCampus, setHubToCampus] = useState(false);

  // Start on today's date (the app clears the date each time this page opens).
  useEffect(() => {
    if (!searchDate) setSearchDate(todayISO);
  }, [searchDate, todayISO, setSearchDate]);

  const from = hubToCampus ? hub : campus;
  const to = hubToCampus ? campus : hub;

  // ── Watch this search: one button state for both the results and the "no rides" card ──
  const watchTarget = searchCriteria ?? emptySearch;
  const uid = currentUser?.uid ?? "";
  const alertId = uid && watchTarget ? buildAlertId(uid, watchTarget.date, watchTarget.from, watchTarget.to) : "";
  const isWatching = alerts.some((a) => a.id === alertId);
  const capReached = !isWatching && alerts.length >= MAX_ALERTS;
  let watchLabel = "Watch this search";
  let watchDisabled = false;
  let onWatch: () => void = handleWatchSearch;
  if (!alertsLoaded && alertsError) {
    watchLabel = "Couldn't load. Tap to retry";
    onWatch = () => {
      if (uid) void fetchAlertsData(uid);
    };
  } else if (!alertsLoaded || alertsLoading) {
    watchLabel = "Loading…";
    watchDisabled = true;
  } else if (isWatching) {
    watchLabel = "Watching ✓";
    watchDisabled = true;
  } else if (capReached) {
    watchDisabled = true;
  } else if (creatingAlert) {
    watchLabel = "Saving…";
    watchDisabled = true;
  }

  const watchNotes = (
    <>
      {capReached && (
        <p className="ix-hint">You can watch up to {MAX_ALERTS} searches. Remove one on the Watched searches page.</p>
      )}
      {watchMessage &&
        (watchMessage.text.startsWith("Could not save") ? (
          <p role="alert" className="ix-error">
            {watchMessage.text}
          </p>
        ) : (
          <p className="ix-msg" role="status">
            {watchMessage.text}{" "}
            {watchMessage.showLink && (
              <button type="button" className="ix-link" onClick={() => navigate("/alerts")}>
                See it on Watched searches →
              </button>
            )}
          </p>
        ))}
    </>
  );

  const hasResults = searchResults.length > 0;
  const showEmpty = !hasResults && emptySearch !== null;
  const showError = !hasResults && emptySearch === null && Boolean(searchMessage) && !isSearching;
  const start = (safeSearchPage - 1) * SEARCH_PAGE_SIZE + 1;
  const end = Math.min(safeSearchPage * SEARCH_PAGE_SIZE, searchResults.length);

  return (
    <section className="ix-page animate-rise">
      <TopBar wideOnly />
      <PageHeader title="Find a ride" onBack={() => navigate("/app")} />

      {sharedRideError && (
        <p role="alert" className="ix-error">
          {sharedRideError}
        </p>
      )}

      {sharedRide && (
        <section className="ix-shared" aria-label={fromBoard ? "Ride leaving soon" : "Shared ride"}>
          <h2 className="ix-section-label">{fromBoard ? "LEAVING SOON" : "SHARED WITH YOU"}</h2>
          <RideCard
            ride={sharedRide}
            dark={isDark}
            highlight
            onShare={handleShareRide}
            onRevealContact={handleRevealContact}
          />
          <p className="ix-hint">Looking for a different ride? Search below.</p>
        </section>
      )}

      <div className="ix-search-layout">
        <form className="ix-panel" onSubmit={handleSearchRide} aria-label="Search rides">
          <RoutePicker
            idPrefix="search"
            campusOptions={CAMPUS_OPTIONS}
            campus={campus}
            onCampusChange={setCampus}
            hub={hub}
            onHubChange={setHub}
            hubToCampus={hubToCampus}
            onSwap={() => setHubToCampus((v) => !v)}
          />
          <input type="hidden" name="from" value={from} />
          <input type="hidden" name="to" value={to} />
          <div className="ix-indent">
            <span aria-hidden="true" />
            <DateField label="DATE" name="date" value={searchDate} min={todayISO} onChange={setSearchDate} required />
          </div>
          <button type="submit" className="ix-btn ix-btn--primary ix-btn--block" disabled={isSearching}>
            <SearchIcon />
            {isSearching ? "Searching…" : "Search rides"}
          </button>
        </form>

        <section className="ix-results" aria-label="Results" aria-busy={isSearching}>
          {isSearching && (
            <p className="ix-hint" role="status">
              Searching…
            </p>
          )}

          {showError && (
            <p role="alert" className="ix-error">
              {searchMessage}
            </p>
          )}

          {!isSearching && !hasResults && !showEmpty && !showError && (
            <p className="ix-hint">Pick where you’re going and the date, then tap Search rides.</p>
          )}

          {hasResults && searchCriteria && (
            <>
              <div className="ix-results__head">
                <h2>
                  {searchResults.length} {searchResults.length === 1 ? "ride" : "rides"}
                </h2>
                <span className="ix-results__sub">{describeSearch(searchCriteria, todayISO)}</span>
              </div>

              <div className="ix-watch">
                <span className="ix-watch__icon" aria-hidden="true">
                  <BellIcon size={17} />
                </span>
                <p className="ix-watch__text">
                  {isWatching
                    ? "You’re watching this search. New rides show up on the bell."
                    : "Get notified when a new ride matches this search."}
                </p>
                <button type="button" className="ix-btn ix-btn--outline" disabled={watchDisabled} onClick={onWatch}>
                  {watchLabel}
                </button>
              </div>
              {watchNotes}

              {totalSearchPages > 1 && (
                <p className="ix-hint">
                  Showing {start}–{end} of {searchResults.length}
                </p>
              )}
              <div className="ix-cards">
                {paginatedSearchResults.map((ride) => (
                  <RideCard
                    key={ride.id}
                    ride={ride}
                    dark={isDark}
                    onShare={handleShareRide}
                    onRevealContact={handleRevealContact}
                  />
                ))}
              </div>
              <Pager current={safeSearchPage} total={totalSearchPages} onChange={setSearchPage} />
            </>
          )}

          {showEmpty && emptySearch && (
            <div className="ix-empty">
              <span className="ix-empty__icon" aria-hidden="true">
                <SearchIcon size={22} />
              </span>
              <h2>No rides found</h2>
              <p>
                No one has posted {describeRoute(emptySearch)} for {dayInSentence(emptySearch.date, todayISO)} yet.
                Post it yourself, or watch it and we’ll show you when someone does.
              </p>
              <div className="ix-empty__actions">
                <button type="button" className="ix-btn ix-btn--primary" onClick={handleEmptySearchPost}>
                  <PlusIcon />
                  Post a ride for {formatShortDate(emptySearch.date, todayISO)}
                </button>
                <button type="button" className="ix-btn ix-btn--outline" disabled={watchDisabled} onClick={onWatch}>
                  <BellIcon size={16} />
                  {watchLabel}
                </button>
              </div>
              {watchNotes}
            </div>
          )}
        </section>
      </div>
      <Footer wideOnly />
    </section>
  );
}
