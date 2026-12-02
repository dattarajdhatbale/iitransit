// ─────────────────────────────────────────────────────────────────────────────
// src/pages/ProfilePage.tsx
//
// Profile: saved phone number, the next ride, upcoming rides and ride history.
// State and handlers come from useApp() (src/app/useAppState.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import { Avatar } from "../components/Avatar";
import { RefreshIcon } from "../components/icons";
import { cn } from "../utils/cn";
import { sanitizeDigits } from "../utils/profileUtils";
import { Pagination } from "../components/Pagination";
import { BackButton } from "../components/BackButton";
import { RideCard } from "../components/RideCard";
import { useApp } from "../app/AppContext";

export function ProfilePage() {
  const {
    navigate,
    isDark,
    cardBg,
    currentUser,
    heading,
    muted,
    handleLogout,
    profileStatus,
    loadUserProfile,
    handleSaveContact,
    userProfile,
    isSavingContact,
    btnMain,
    handleRemoveContact,
    contactStatusMessage,
    loadMyRides,
    setHistoryPage,
    myRidesLoading,
    btnCyan,
    myRidesError,
    myRides,
    nextRide,
    renderUpcomingRide,
    upcoming,
    historyPageItems,
    handleCancelRide,
    handleUpdateSeats,
    handleShareRide,
    handleRevealContact,
    currentHistoryPage,
    historyTotalPages,
    history,
  } = useApp();

  return (
    <section className="mx-auto flex min-h-[85vh] w-full max-w-4xl animate-rise flex-col">
      <BackButton onClick={() => navigate("/app")} dark={isDark} />
      <div className="mx-auto w-full max-w-2xl space-y-6">
        {/* a) Account card */}
        <div className={cn("rounded-3xl p-6 md:p-8 shadow-xl", cardBg)}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <Avatar
                photoURL={currentUser?.photoURL}
                name={currentUser?.displayName}
                email={currentUser?.email}
                className="h-16 w-16"
              />
              <div>
                <h2 className={cn("text-xl font-bold", heading)}>
                  {currentUser?.displayName || "Student"}
                </h2>
                {currentUser?.email && (
                  <p className={cn("text-sm", muted)}>{currentUser.email}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full px-4 py-1.5 text-sm font-semibold bg-red-100 text-red-700 hover:bg-red-200 transition-all"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* b) Contact manager card */}
        <div className={cn("rounded-3xl p-6 md:p-8 shadow-xl space-y-4", cardBg)}>
          <h3 className={cn("text-xl font-bold", heading)}>WhatsApp number</h3>

          {profileStatus === "loading" && (
            <p className={cn("text-sm", muted)}>Loading…</p>
          )}

          {profileStatus === "error" && (
            <div className="flex items-center gap-3">
              <p className="text-sm text-red-500">Could not load your saved number.</p>
              <button
                type="button"
                onClick={() => currentUser?.uid && loadUserProfile(currentUser.uid)}
                className="text-sm font-semibold underline hover:opacity-80 transition-opacity"
              >
                Retry
              </button>
            </div>
          )}

          <form onSubmit={handleSaveContact} className="space-y-3">
            <div className="flex gap-2 items-center flex-wrap sm:flex-nowrap">
              <input
                key={userProfile?.contact ?? "none"}
                name="contact"
                type="tel"
                inputMode="numeric"
                pattern="[6-9][0-9]{9}"
                title="Enter a valid 10-digit Indian mobile number"
                required
                disabled={profileStatus !== "ready" || isSavingContact}
                defaultValue={userProfile?.contact ?? ""}
                onInput={(e) => {
                  e.currentTarget.value = sanitizeDigits(e.currentTarget.value);
                }}
                placeholder="WhatsApp / phone number"
                className="field-input flex-1"
              />
              <button
                type="submit"
                disabled={profileStatus !== "ready" || isSavingContact}
                className={cn(
                  "rounded-full px-5 py-2 text-sm font-semibold transition-all shrink-0",
                  btnMain,
                  (profileStatus !== "ready" || isSavingContact) && "opacity-60 cursor-not-allowed"
                )}
              >
                {isSavingContact ? "Saving…" : "Save"}
              </button>
              {Boolean(userProfile?.contact) && (
                <button
                  type="button"
                  onClick={handleRemoveContact}
                  disabled={profileStatus !== "ready" || isSavingContact}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-semibold bg-red-100 text-red-700 hover:bg-red-200 transition-all shrink-0",
                    (profileStatus !== "ready" || isSavingContact) && "opacity-60 cursor-not-allowed"
                  )}
                >
                  Remove
                </button>
              )}
            </div>

            {contactStatusMessage && (
              <p
                aria-live="polite"
                className={cn(
                  "text-sm font-medium",
                  contactStatusMessage === "Could not save. Please try again."
                    ? "text-red-500"
                    : "text-emerald-500"
                )}
              >
                {contactStatusMessage}
              </p>
            )}

            <p className={cn("text-xs leading-relaxed", muted)}>
              Pre-fills new rides. Past rides keep their original number.
            </p>
          </form>
        </div>

        {/* c) My Rides card */}
        <div className={cn("rounded-3xl p-6 md:p-8 shadow-xl", cardBg)}>
          <div className="mb-7 flex items-center justify-between gap-4">
            <h2 className={cn("text-xl font-bold", heading)}>My Rides</h2>
            <button
              type="button"
              onClick={() => {
                loadMyRides({ fresh: true });
                setHistoryPage(1);
              }}
              disabled={myRidesLoading}
              aria-label="Refresh rides"
              className={cn(
                "rounded-full p-2.5 text-sm font-semibold transition-all",
                btnCyan,
                myRidesLoading && "opacity-60 cursor-not-allowed"
              )}
            >
              <RefreshIcon className={cn("h-5 w-5", myRidesLoading && "animate-spin")} />
            </button>
          </div>

          {myRidesError && (
            <p className="text-red-500 text-center mb-4">{myRidesError}</p>
          )}

          {myRidesLoading && myRides.length === 0 ? (
            <p className={cn("text-center text-lg", muted)}>Loading rides…</p>
          ) : myRides.length === 0 && !myRidesError ? (
            <div className="text-center space-y-4 py-4">
              <p className={cn("text-lg", muted)}>You haven't posted any rides yet.</p>
              <button
                type="button"
                onClick={() => navigate("/post")}
                className={cn("rounded-full px-6 py-2.5 text-sm font-semibold transition-all", btnMain)}
              >
                Post a ride
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {nextRide && (
                <div className="space-y-4">
                  <p className={cn("text-xs font-semibold uppercase tracking-widest", muted)}>
                    Next ride
                  </p>
                  {renderUpcomingRide(nextRide)}
                </div>
              )}

              {upcoming.length > 0 && (
                <div className="space-y-4">
                  <p className={cn("text-xs font-semibold uppercase tracking-widest", muted)}>
                    Other upcoming
                  </p>
                  {upcoming.map((ride) => renderUpcomingRide(ride))}
                </div>
              )}

              {history.length > 0 && (
                <div className="space-y-4">
                  {(nextRide || upcoming.length > 0) && (
                    <div className={cn("border-t pt-2", isDark ? "border-[rgba(255,255,255,0.06)]" : "border-[#ddd2ea]")} />
                  )}
                  <p className={cn("text-xs font-semibold uppercase tracking-widest", muted)}>
                    Past & Cancelled
                  </p>
                  <div className="space-y-4">
                    {historyPageItems.map((ride) => (
                      <RideCard
                        key={ride.id}
                        ride={ride}
                        dark={isDark}
                        showActions
                        onCancel={handleCancelRide}
                        onUpdateSeats={handleUpdateSeats}
                        onShare={handleShareRide}
                        onRevealContact={handleRevealContact}
                      />
                    ))}
                  </div>

                  <Pagination
                    currentPage={currentHistoryPage}
                    totalPages={historyTotalPages}
                    onPageChange={setHistoryPage}
                    isDark={isDark}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
