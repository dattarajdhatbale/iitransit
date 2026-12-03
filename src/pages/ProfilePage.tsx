// ─────────────────────────────────────────────────────────────────────────────
// src/pages/ProfilePage.tsx
//
// Profile: your name and email, your saved WhatsApp number, Sign out, and your rides: upcoming
// rides as tickets (seats, Share, Cancel) and past or cancelled rides as stubs, 6 a page.
// On wide screens the profile card sits on the left and your rides on the right.
// State and handlers come from useApp() (src/app/useAppState.tsx). The number form still submits
// a `contact` field to handleSaveContact, exactly as before the redesign.
// ─────────────────────────────────────────────────────────────────────────────

import { useRef } from "react";
import { Avatar } from "../components/Avatar";
import { TopBar } from "../components/TopBar";
import { PageHeader } from "../components/PageHeader";
import { Footer } from "../components/Footer";
import { Pager } from "../components/Pager";
import { RideCard } from "../components/RideCard";
import { PlusIcon, RefreshIcon, SignOutIcon, TrashIcon } from "../components/ixIcons";
import { sanitizeDigits } from "../utils/profileUtils";
import { cn } from "../utils/cn";
import { useApp } from "../app/AppContext";

// The two messages handleSaveContact / handleRemoveContact set that are not errors.
const CONTACT_OK = new Set(["Number saved.", "Number removed."]);

export function ProfilePage() {
  const {
    navigate,
    isDark,
    currentUser,
    handleLogout,
    profileStatus,
    loadUserProfile,
    handleSaveContact,
    userProfile,
    isSavingContact,
    handleRemoveContact,
    contactStatusMessage,
    loadMyRides,
    setHistoryPage,
    myRidesLoading,
    myRidesLoaded,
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

  const historyRef = useRef<HTMLDivElement>(null);
  const savedContact = userProfile?.contact ?? "";
  const numberBusy = profileStatus !== "ready" || isSavingContact;
  const upcomingRides = nextRide ? [nextRide, ...upcoming] : upcoming;

  // Changing the page of past rides brings their heading back into view if it scrolled away.
  const changeHistoryPage = (page: number) => {
    setHistoryPage(page);
    const top = historyRef.current?.getBoundingClientRect().top;
    if (top !== undefined && top < 0) historyRef.current?.scrollIntoView({ block: "start" });
  };

  // ── Your rides ──────────────────────────────────────────────────────────────
  let rides;
  if (!myRidesLoaded && myRidesError) {
    rides = (
      <div className="ix-empty">
        <h2>Couldn't load your rides</h2>
        <p>Check your connection and try again.</p>
        <div className="ix-empty__actions">
          <button type="button" className="ix-btn ix-btn--outline" onClick={() => void loadMyRides({ fresh: true })}>
            <RefreshIcon size={16} />
            Try again
          </button>
        </div>
      </div>
    );
  } else if (!myRidesLoaded) {
    rides = (
      <div className="ix-profile__skeleton" aria-label="Loading your rides">
        <span />
        <span />
      </div>
    );
  } else if (myRides.length === 0) {
    rides = (
      <div className="ix-empty">
        <h2>You haven’t posted any rides yet</h2>
        <p>Rides you post show up here, so you can change seats or cancel.</p>
        <div className="ix-empty__actions">
          <button type="button" className="ix-btn ix-btn--primary" onClick={() => navigate("/post")}>
            <PlusIcon />
            Post a ride
          </button>
        </div>
      </div>
    );
  } else {
    rides = (
      <>
        {upcomingRides.length > 0 ? (
          <div className="ix-profile__group">
            <h3 className="ix-section-label">UPCOMING · {upcomingRides.length}</h3>
            {upcomingRides.map((ride) => renderUpcomingRide(ride))}
          </div>
        ) : (
          <p className="ix-msg">
            No upcoming rides.{" "}
            <button type="button" className="ix-link" onClick={() => navigate("/post")}>
              Post a ride
            </button>
          </p>
        )}

        {history.length > 0 && (
          <div className="ix-profile__group" ref={historyRef}>
            <h3 className="ix-section-label">PAST &amp; CANCELLED · {history.length}</h3>
            <div className="ix-stubs">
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
            <Pager current={currentHistoryPage} total={historyTotalPages} onChange={changeHistoryPage} />
          </div>
        )}
      </>
    );
  }

  return (
    <section className="ix-page animate-rise">
      <TopBar wideOnly />
      <PageHeader title="Profile" onBack={() => navigate("/app")} />

      <div className="ix-profile">
        {/* ── Profile card ── */}
        <section className="ix-panel ix-profile__card" aria-label="Your profile">
          <div className="ix-profile__who">
            <Avatar
              photoURL={currentUser?.photoURL}
              name={currentUser?.displayName}
              email={currentUser?.email}
              className="ix-profile__avatar"
            />
            <div className="ix-profile__name">
              <h2>{currentUser?.displayName || "Student"}</h2>
              {currentUser?.email && <span>{currentUser.email}</span>}
            </div>
          </div>

          <form className="ix-profile__number" onSubmit={handleSaveContact} aria-label="Your WhatsApp number">
            <label htmlFor="profile-contact" className="ix-label">
              WHATSAPP NUMBER
            </label>
            <div className="ix-profile__row">
              <div className="ix-input ix-input--mono">
                <span className="ix-input__affix">+91</span>
                <input
                  id="profile-contact"
                  key={savedContact || "none"}
                  name="contact"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="[6-9][0-9]{9}"
                  title="A 10-digit Indian mobile number"
                  required
                  disabled={numberBusy}
                  defaultValue={savedContact}
                  placeholder={profileStatus === "loading" ? "Loading…" : "10-digit number"}
                  onInput={(e) => {
                    e.currentTarget.value = sanitizeDigits(e.currentTarget.value);
                  }}
                />
              </div>
              <button type="submit" className="ix-btn ix-btn--primary" disabled={numberBusy}>
                {isSavingContact ? "Saving…" : "Save"}
              </button>
              {savedContact && (
                <button
                  type="button"
                  className="ix-iconbtn ix-iconbtn--danger"
                  aria-label="Remove saved number"
                  onClick={() => void handleRemoveContact()}
                  disabled={numberBusy}
                >
                  <TrashIcon />
                </button>
              )}
            </div>

            {profileStatus === "error" && (
              <p role="alert" className="ix-error">
                Couldn't load your saved number.{" "}
                <button
                  type="button"
                  className="ix-link"
                  onClick={() => currentUser?.uid && void loadUserProfile(currentUser.uid)}
                >
                  Try again
                </button>
              </p>
            )}
            {contactStatusMessage && (
              <p
                role={CONTACT_OK.has(contactStatusMessage) ? "status" : "alert"}
                className={CONTACT_OK.has(contactStatusMessage) ? "ix-msg" : "ix-error"}
              >
                {contactStatusMessage}
              </p>
            )}
            <p className="ix-hint">Fills in new rides for you. Rides you’ve already posted keep their number.</p>
          </form>

          <button type="button" className="ix-btn ix-btn--signout" onClick={() => void handleLogout()}>
            <SignOutIcon size={17} />
            Sign out
          </button>
        </section>

        {/* ── Your rides ── */}
        <section className="ix-profile__rides" aria-labelledby="my-rides-title" aria-busy={myRidesLoading}>
          <div className="ix-profile__ridehead">
            <h2 id="my-rides-title">My rides</h2>
            <button
              type="button"
              className="ix-roundbtn"
              aria-label="Refresh my rides"
              disabled={myRidesLoading}
              onClick={() => {
                setHistoryPage(1);
                void loadMyRides({ fresh: true });
              }}
            >
              <span className={cn("ix-refresh", myRidesLoading && "is-spinning")}>
                <RefreshIcon size={18} />
              </span>
            </button>
          </div>
          {myRidesLoaded && myRidesError && (
            <p role="alert" className="ix-error">
              {myRidesError}
            </p>
          )}
          {rides}
        </section>
      </div>
      <Footer wideOnly />
    </section>
  );
}
