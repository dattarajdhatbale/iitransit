// ─────────────────────────────────────────────────────────────────────────────
// src/pages/SignInPage.tsx
//
// Sign in with a Google @iitbbs.ac.in account. Why a sign-in didn't work (another account, a
// blocked pop-up, no connection) shows here instead of in a browser alert. Someone already signed
// in is sent on to where they were going.
// State and handlers come from useApp() (src/app/useAppState.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import { Navigate, useLocation } from "react-router-dom";
import { ALLOWED_EMAIL_DOMAIN } from "../constants";
import { TopBar } from "../components/TopBar";
import { PageHeader } from "../components/PageHeader";
import { Footer } from "../components/Footer";
import { ArrowIcon, SignInIcon } from "../components/ixIcons";
import { useApp } from "../app/AppContext";

export function SignInPage() {
  const { navigate, currentUser, handleAuth, isAuthenticating, authError } = useApp();
  const location = useLocation();

  if (currentUser) {
    const from = (location.state as { from?: { pathname: string; search?: string } } | null)?.from;
    return <Navigate to={from ? `${from.pathname}${from.search || ""}` : "/app"} replace />;
  }

  return (
    <section className="ix-page animate-rise">
      <TopBar wideOnly hideSignIn />
      <PageHeader title="Sign in" onBack={() => navigate("/app")} />

      <div className="ix-signin">
        <section className="ix-panel ix-signin__card" aria-labelledby="signin-title">
          <div className="ix-signin__route" aria-hidden="true">
            <span>MHR</span>
            <span className="ix-signin__dash">
              <span />
              <ArrowIcon />
            </span>
            <span className="ix-signin__to">KUR</span>
          </div>

          <div className="ix-signin__text">
            <h2 id="signin-title">Welcome to IITransit</h2>
            <p>Sign in with your institute Google account to post a ride, find one, and split the fare.</p>
          </div>

          {authError && (
            <p role="alert" className="ix-error">
              {authError}
            </p>
          )}

          <button
            type="button"
            className="ix-btn ix-btn--primary ix-btn--block"
            onClick={() => void handleAuth()}
            disabled={isAuthenticating}
            aria-busy={isAuthenticating}
          >
            <SignInIcon />
            {isAuthenticating ? "Waiting for Google…" : "Continue with Google"}
          </button>
          <p className="ix-signin__only">Only @{ALLOWED_EMAIL_DOMAIN} accounts are accepted.</p>
        </section>

        <p className="ix-signin__note">
          Your phone number is only shown to students who tap Show contact on a ride you post.
        </p>
      </div>
      <Footer wideOnly />
    </section>
  );
}
