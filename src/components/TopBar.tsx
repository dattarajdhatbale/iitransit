// ─────────────────────────────────────────────────────────────────────────────
// src/components/TopBar.tsx
//
// The top bar: light/dark toggle on the left, IITransit in the centre, and on the right the
// watched-searches bell (with its new-match count) and your avatar, or Sign in when signed out.
// `wideOnly` hides it on phones, where sub-pages show only their back header. While Firebase is
// still checking the sign-in, the right side stays empty instead of flashing "Sign in".
// `hideSignIn` leaves out the Sign in button (on the sign-in page itself). The light/dark toggle
// shows only with `themeToggle` (Home); elsewhere an empty space keeps IITransit centred.
// ─────────────────────────────────────────────────────────────────────────────

import { Avatar } from "./Avatar";
import { cn } from "../utils/cn";
import { useApp } from "../app/AppContext";
import { BellIcon, MoonIcon, SignInIcon, SunIcon } from "./ixIcons";

export function TopBar({
  wideOnly = false,
  hideSignIn = false,
  themeToggle = false,
}: {
  wideOnly?: boolean;
  hideSignIn?: boolean;
  themeToggle?: boolean;
}) {
  const { isDark, setIsDark, currentUser, authLoading, alerts, unreadAlertCount, navigate } = useApp();

  return (
    <header className={cn("ix-topbar", wideOnly && "ix-topbar--wide")}>
      {themeToggle ? (
        <div className="ix-toggle" role="group" aria-label="Theme">
          <button
            type="button"
            className="is-sun"
            aria-label="Light theme"
            aria-pressed={!isDark}
            onClick={() => setIsDark(false)}
          >
            <SunIcon />
          </button>
          <button type="button" aria-label="Dark theme" aria-pressed={isDark} onClick={() => setIsDark(true)}>
            <MoonIcon />
          </button>
        </div>
      ) : (
        <span aria-hidden="true" />
      )}

      <a
        href="/app"
        className="ix-wordmark"
        onClick={(e) => {
          e.preventDefault();
          navigate("/app");
        }}
      >
        IITransit
      </a>

      <div className="ix-topbar__right">
        {authLoading && !currentUser ? (
          <span className="ix-topbar__pending" aria-hidden="true" />
        ) : currentUser ? (
          <>
            {alerts.length > 0 && (
              <button
                type="button"
                className="ix-roundbtn"
                aria-label={unreadAlertCount > 0 ? `Watched searches, ${unreadAlertCount} new` : "Watched searches"}
                onClick={() => navigate("/alerts")}
              >
                <BellIcon />
                {unreadAlertCount > 0 && (
                  <span className="ix-badge" aria-hidden="true">
                    {unreadAlertCount > 9 ? "9+" : unreadAlertCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              className="ix-avatar-btn"
              aria-label="Your profile and rides"
              onClick={() => navigate("/profile")}
            >
              <Avatar photoURL={currentUser.photoURL} name={currentUser.displayName} email={currentUser.email} />
            </button>
          </>
        ) : hideSignIn ? (
          <span className="ix-topbar__pending" aria-hidden="true" />
        ) : (
          <button type="button" className="ix-btn ix-btn--primary" onClick={() => navigate("/auth")}>
            <SignInIcon size={16} />
            Sign in
          </button>
        )}
      </div>
    </header>
  );
}
