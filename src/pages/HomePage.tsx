// ─────────────────────────────────────────────────────────────────────────────
// src/pages/HomePage.tsx
//
// Home (/app): the top bar, a greeting, your next ride, Post a ride and Find a ride, the
// "Leaving soon" board, the install banner and the footer.
// State and handlers come from useApp() (src/app/useAppState.tsx). Your rides are loaded on
// Home as well as on Profile, and cached for a minute (db.ts), to show your next one.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState, type MouseEvent } from "react";
import { TopBar } from "../components/TopBar";
import { RideCard } from "../components/RideCard";
import { LeavingSoon } from "../components/LeavingSoon";
import {
  ArrowIcon,
  ChevronRightIcon,
  FeedbackIcon,
  InstallIcon,
  LinkedInIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
} from "../components/ixIcons";
import { useApp } from "../app/AppContext";
import { LEAVING_SOON_ENABLED } from "../constants";
import { isReturningUser } from "../returningUser";
import { getLocalDateISO, nowSeconds } from "../utils/dates";
import { getTrueTime } from "../utils/timeUtils";
import { partitionRides } from "../utils/profileUtils";
import { firstName, greetingFor, nextRideLine } from "../utils/homeDisplay";

const FEEDBACK_URL = "https://forms.gle/tfoRdKjGRmBJkwSM9";
const LINKEDIN_URL = "https://www.linkedin.com/in/dattarajdhatbale/";
const TAGLINE = "Split the ride. Save the fare.";

// A plain click opens the page in the app; a click with a modifier key (new tab) is left to the browser.
function isPlainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

export function HomePage() {
  const {
    navigate,
    isDark,
    currentUser,
    authLoading,
    myRides,
    myRidesLoaded,
    myRidesError,
    loadMyRides,
    installPrompt,
    handleInstall,
  } = useApp();

  // Re-render every 30 seconds, so the greeting, "leaves in N min" and your next ride stay current.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const goTo = (path: string) => (e: MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    navigate(path);
  };

  const nowSec = nowSeconds();
  const todayISO = getLocalDateISO();
  const signedIn = !!currentUser;
  // While Firebase is still checking the sign-in, someone who has signed in here before most
  // likely still is: show the signed-in layout's placeholders instead of flashing the signed-out one.
  const pending = authLoading && isReturningUser();

  const nextRide = signedIn ? partitionRides(myRides, nowSec).nextRide : null;
  const name = signedIn ? firstName(currentUser?.displayName) : "";
  const hello = greetingFor(new Date(getTrueTime()).getHours());

  let subline: string;
  if (authLoading) subline = TAGLINE;
  else if (!signedIn) subline = `${TAGLINE} Sign in with your institute account to post or find a ride.`;
  else if (nextRide)
    subline = nextRideLine(
      { to: nextRide.to, date: nextRide.date, time: nextRide.time, departureSeconds: nextRide.departureAt.seconds },
      nowSec,
      todayISO,
    );
  else subline = TAGLINE;

  // ── Your next ride ──────────────────────────────────────────────────────────
  let nextCard = null;
  if (pending || (signedIn && !myRidesLoaded && !myRidesError)) {
    nextCard = (
      <section className="ix-next" aria-label="Your next ride" aria-busy="true">
        <span className="ix-next__label">YOUR NEXT RIDE</span>
        <div className="ix-next__skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </section>
    );
  } else if (signedIn && nextRide) {
    nextCard = (
      <a className="ix-next ix-next--link" href="/profile" onClick={goTo("/profile")}>
        <span className="ix-next__label">
          YOUR NEXT RIDE
          <span className="ix-next__more">
            Your rides
            <ChevronRightIcon size={15} />
          </span>
        </span>
        <RideCard ride={nextRide} dark={isDark} showActions compact />
      </a>
    );
  } else if (signedIn && !myRidesLoaded && myRidesError) {
    nextCard = (
      <section className="ix-next" aria-label="Your next ride">
        <span className="ix-next__label">YOUR NEXT RIDE</span>
        <div className="ix-next__body">
          <p className="ix-next__text">Couldn't load your rides. Check your connection.</p>
          <button type="button" className="ix-btn ix-btn--outline" onClick={() => void loadMyRides()}>
            <RefreshIcon size={16} />
            Try again
          </button>
        </div>
      </section>
    );
  } else if (signedIn) {
    nextCard = (
      <section className="ix-next" aria-label="Your next ride">
        <span className="ix-next__label">YOUR NEXT RIDE</span>
        <div className="ix-next__body">
          <div className="ix-next__blank" aria-hidden="true">
            <span>Campus</span>
            <span className="ix-next__dash">
              <span />
              <ArrowIcon size={16} />
            </span>
            <span>?</span>
          </div>
          <div>
            <h2 className="ix-next__title">No ride planned yet</h2>
            <p className="ix-next__text">
              {LEAVING_SOON_ENABLED ? "Post your ride or join one below." : "Post your ride or find one."} Your next
              trip will show up here, with its time and seats.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="ix-page ix-home animate-rise">
      <TopBar />

      <div className={nextCard ? "ix-home__hero" : "ix-home__hero ix-home__hero--solo"}>
        <div className="ix-home__greet">
          <h1>{name ? `${hello}, ${name}` : hello}</h1>
          <p>{subline}</p>
        </div>

        {nextCard}

        <div className="ix-home__actions">
          <a className="ix-btn ix-btn--primary" href="/post" onClick={goTo("/post")}>
            <PlusIcon />
            Post a ride
          </a>
          <a className="ix-btn ix-btn--outline ix-btn--card" href="/search" onClick={goTo("/search")}>
            <SearchIcon />
            Find a ride
          </a>
        </div>
      </div>

      {LEAVING_SOON_ENABLED &&
        (pending ? (
          <section className="ix-board" aria-label="Rides leaving soon" aria-busy="true">
            <div className="ix-board__head">
              <span className="ix-board__title">LEAVING SOON</span>
            </div>
            <div className="ix-board__skeleton" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          </section>
        ) : authLoading ? null : (
          <LeavingSoon />
        ))}

      {installPrompt && (
        <div className="ix-install">
          <span className="ix-install__icon">
            <InstallIcon />
          </span>
          <span className="ix-install__text">
            <strong>Install IITransit</strong>
            <span>Open it from your home screen, like an app.</span>
          </span>
          <button type="button" className="ix-btn ix-btn--primary" onClick={() => void handleInstall()}>
            Install
          </button>
        </div>
      )}

      <footer className="ix-footer">
        <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
          <FeedbackIcon size={16} />
          Send feedback
        </a>
        <span aria-hidden="true">·</span>
        <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" title="The creator on LinkedIn">
          <LinkedInIcon size={16} />
          LinkedIn
        </a>
      </footer>
    </section>
  );
}
