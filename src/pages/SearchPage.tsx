// ─────────────────────────────────────────────────────────────────────────────
// src/pages/SearchPage.tsx
//
// Search rides: the search form, results, shared-ride link, and watching a search.
// State and handlers come from useApp() (src/app/useAppState.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import { ChevronDownIcon, BellIcon } from "../components/icons";
import {
  COLLEGE_LOCATIONS,
  TRANSIT_LOCATIONS,
  buildAlertId,
  MAX_ALERTS,
} from "../utils/alertUtils";
import { cn } from "../utils/cn";
import { Pagination } from "../components/Pagination";
import { formatShortDate } from "../utils/dates";
import { BackButton } from "../components/BackButton";
import { RideCard } from "../components/RideCard";
import { useApp } from "../app/AppContext";

export function SearchPage() {
  const {
    navigate,
    isDark,
    sharedRideError,
    sharedRide,
    cardBg,
    muted,
    handleShareRide,
    handleRevealContact,
    heading,
    handleSearchRide,
    searchDate,
    todayISO,
    setSearchDate,
    isSearching,
    btnMain,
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
    btnCyan,
    watchMessage,
    searchCriteria,
    paginatedSearchResults,
    safeSearchPage,
    totalSearchPages,
    setSearchPage,
  } = useApp();

  return (
    <section className="mx-auto flex min-h-[85vh] w-full max-w-4xl animate-rise flex-col">
      <BackButton onClick={() => navigate("/app")} dark={isDark} />

      {/* ── Shared ride deep link result ── */}
      {sharedRideError && (
        <div className={cn("mx-auto w-full max-w-2xl mb-4 rounded-xl px-4 py-3 text-sm font-medium",
          isDark
            ? "bg-red-900/40 text-red-300 border border-red-700/40"
            : "bg-red-50 text-red-700 border border-red-200")}>
          {sharedRideError}
        </div>
      )}

      {sharedRide && (
        <div className={cn("mx-auto w-full max-w-2xl mb-6 rounded-3xl p-6 shadow-xl", cardBg)}>
          <p className={cn("mb-3 text-xs font-semibold uppercase tracking-widest", muted)}>
            Shared Ride
          </p>
          <RideCard
            ride={sharedRide}
            dark={isDark}
            highlight={true}
            onShare={handleShareRide}
            onRevealContact={handleRevealContact}
          />
        </div>
      )}

      <div className={cn("mx-auto w-full max-w-2xl rounded-3xl p-8 shadow-xl md:p-10", cardBg)}>
        <h2 className={cn("mb-7 text-center text-3xl md:text-4xl font-bold", heading)}>Search Rides</h2>

        <form className="space-y-4" onSubmit={handleSearchRide}>
          <div className="relative w-full">
            <select name="from" defaultValue="" className="field-input !pr-12 appearance-none w-full">
              <option value="">Any departure location</option>
              <optgroup label="Campus">
                {COLLEGE_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </optgroup>
              <optgroup label="Transit Hubs">
                {TRANSIT_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </optgroup>
            </select>
            <ChevronDownIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          </div>
          <div className="relative w-full">
            <select name="to" defaultValue="" className="field-input !pr-12 appearance-none w-full">
              <option value="">Any destination</option>
              <optgroup label="Campus">
                {COLLEGE_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </optgroup>
              <optgroup label="Transit Hubs">
                {TRANSIT_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
              </optgroup>
            </select>
            <ChevronDownIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 pointer-events-none" />
          </div>
          <div className="relative w-full field-input flex items-center justify-start overflow-hidden focus-within:ring-2 focus-within:ring-[#8B5CF6]/50">
            <span className={searchDate ? "text-current" : "text-slate-400 pointer-events-none"}>
              {searchDate || "Travel Date"}
            </span>
            <input
              name="date"
              type="date"
              min={todayISO}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              onClick={(e) => {
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // Ignore unsupported browsers
                }
              }}
              onChange={(e) => setSearchDate(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSearching}
            className={cn("w-full rounded-full px-7 py-4 text-xl font-semibold transition-all hover:-translate-y-0.5",
              btnMain, isSearching && "opacity-60 cursor-not-allowed")}
          >
            {isSearching ? "Searching…" : "Search"}
          </button>
        </form>

        {searchMessage && searchResults.length === 0 && (
          <div className="mt-6 text-center space-y-3">
            {emptySearch !== null ? (
              <div className="space-y-1">
                <p className={cn("text-lg font-medium", heading)}>No rides found</p>
                <p className={cn("text-sm text-slate-500 dark:text-slate-400", isDark ? "text-slate-400" : "text-slate-500")}>
                  Try adjusting your filters or post a ride.
                </p>
              </div>
            ) : (
              <p className={cn("text-xl", muted)}>{searchMessage}</p>
            )}
            {emptySearch !== null && (() => {
              const uid = currentUser?.uid ?? "";
              const currentAlertId = uid && emptySearch ? buildAlertId(uid, emptySearch.date, emptySearch.from, emptySearch.to) : "";
              const isWatching = alerts.some((a) => a.id === currentAlertId);
              const isCapReached = !isWatching && alerts.length >= MAX_ALERTS;

              let watchBtnLabel = "Watch this search";
              let watchBtnDisabled = false;
              let onWatchClick: () => void = handleWatchSearch;

              if (!alertsLoaded && alertsError) {
                watchBtnLabel = "Couldn't load, tap to retry";
                watchBtnDisabled = false;
                onWatchClick = () => { if (uid) void fetchAlertsData(uid); };
              } else if (!alertsLoaded || alertsLoading) {
                watchBtnLabel = "Loading...";
                watchBtnDisabled = true;
              } else if (isWatching) {
                watchBtnLabel = "Watching ✓";
                watchBtnDisabled = true;
              } else if (isCapReached) {
                watchBtnLabel = "Watch this search";
                watchBtnDisabled = true;
              } else if (creatingAlert) {
                watchBtnLabel = "Saving...";
                watchBtnDisabled = true;
              } else {
                watchBtnLabel = "Watch this search";
                watchBtnDisabled = false;
                onWatchClick = handleWatchSearch;
              }

              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleEmptySearchPost}
                      className={cn("rounded-full px-6 py-2 text-sm font-semibold transition-all", btnMain)}
                    >
                      Post a ride for {formatShortDate(emptySearch.date)}
                    </button>
                    {Boolean(emptySearch.date) && (
                      <button
                        type="button"
                        disabled={watchBtnDisabled}
                        onClick={onWatchClick}
                        className={cn(
                          "rounded-full px-6 py-2 text-sm font-semibold transition-all",
                          btnCyan,
                          watchBtnDisabled && "opacity-60 cursor-not-allowed"
                        )}
                      >
                        {watchBtnLabel}
                      </button>
                    )}
                  </div>
                  {isCapReached && (
                    <p className={cn("text-xs", muted)}>
                      You can watch up to 5 searches. Remove one on the alerts page.
                    </p>
                  )}
                  {watchMessage && (
                    <div className="space-y-1 text-sm">
                      <p className={cn(isDark ? "text-slate-300" : "text-slate-700")}>
                        {watchMessage.text}
                      </p>
                      {watchMessage.showLink && (
                        <button
                          type="button"
                          onClick={() => navigate("/alerts")}
                          className={cn(
                            "font-semibold underline underline-offset-2 transition-colors",
                            isDark ? "text-cyan-400 hover:text-cyan-300" : "text-cyan-700 hover:text-cyan-800"
                          )}
                        >
                          View on alerts page →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {searchResults.length > 0 && (() => {
          const uid = currentUser?.uid ?? "";
          const activeCriteria = searchCriteria ?? emptySearch;
          const currentAlertId = uid && activeCriteria ? buildAlertId(uid, activeCriteria.date, activeCriteria.from, activeCriteria.to) : "";
          const isWatching = alerts.some((a) => a.id === currentAlertId);
          const isCapReached = !isWatching && alerts.length >= MAX_ALERTS;
          const watchBtnDisabled = !alertsLoaded || alertsLoading || isWatching || isCapReached || creatingAlert;

          return (
            <div className="mt-6">
              <div className="mb-3 flex flex-wrap items-center gap-2 px-1 text-sm">
                <span className={cn("font-medium", isDark ? "text-slate-400" : "text-slate-600")}>
                  {searchResults.length} {searchResults.length === 1 ? "ride" : "rides"} found
                </span>
                <span aria-hidden="true" className={isDark ? "text-slate-600" : "text-slate-300"}>
                  ·
                </span>
                {isWatching ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-medium cursor-default",
                      isDark ? "text-emerald-400" : "text-emerald-600"
                    )}
                  >
                    ✓ Watching
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={watchBtnDisabled}
                    onClick={handleWatchSearch}
                    title={isCapReached ? "You can watch up to 5 searches. Remove one on the alerts page." : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 font-medium transition-colors",
                      isDark ? "text-cyan-400 hover:text-cyan-300" : "text-cyan-700 hover:text-cyan-600",
                      watchBtnDisabled && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <BellIcon className="h-3.5 w-3.5 shrink-0" />
                    {creatingAlert ? "Saving..." : "Watch this search"}
                  </button>
                )}
              </div>

              {watchMessage && !watchMessage.showLink && watchMessage.text.includes("Could not save") && (
                <p className="mb-3 px-1 text-xs text-red-500">
                  {watchMessage.text}
                </p>
              )}
              {isCapReached && !isWatching && (
                <p className={cn("mb-3 px-1 text-xs", muted)}>
                  You can watch up to 5 searches. Remove one on the alerts page.
                </p>
              )}

              <div className="space-y-4">
                {paginatedSearchResults.map((ride) => (
                  <RideCard
                    key={ride.id}
                    ride={ride}
                    dark={isDark}
                    onShare={handleShareRide}
                    onRevealContact={handleRevealContact}
                  />
                ))}
                <Pagination
                  currentPage={safeSearchPage}
                  totalPages={totalSearchPages}
                  onPageChange={setSearchPage}
                  isDark={isDark}
                />
              </div>
            </div>
          );
        })()}
      </div>
    </section>
  );
}
