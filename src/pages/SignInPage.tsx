// ─────────────────────────────────────────────────────────────────────────────
// src/pages/SignInPage.tsx
//
// Sign in with a Google @iitbbs.ac.in account.
// State and handlers come from useApp() (src/app/useAppState.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import { GoogleIcon } from "../components/icons";
import { cn } from "../utils/cn";
import { ALLOWED_EMAIL_DOMAIN } from "../constants";
import { BackButton } from "../components/BackButton";
import { useApp } from "../app/AppContext";

export function SignInPage() {
  const {
    navigate,
    isDark,
    cardBg,
    heading,
    handleAuth,
    isAuthenticating,
    muted,
  } = useApp();

  return (
    <section className="mx-auto flex min-h-[85vh] w-full max-w-4xl animate-rise flex-col">
      <BackButton onClick={() => navigate("/app")} dark={isDark} />
      <div className={cn("mx-auto mt-6 w-full max-w-xl rounded-3xl p-8 text-center shadow-xl md:p-12", cardBg)}>
        <h2 className={cn("mb-8 text-5xl font-bold", heading)}>Sign In</h2>
        <button
          type="button"
          onClick={handleAuth}
          disabled={isAuthenticating}
          className={cn(
            "mx-auto mb-6 inline-flex items-center gap-3 rounded-xl border px-7 py-4 text-xl font-medium transition-all",
            isDark
              ? "border-[rgba(255,255,255,0.08)] bg-[#1A2540] text-[#F8FAFC] hover:bg-[#1E2D4A] hover:border-[rgba(139,92,246,0.3)]"
              : "border-[#ddd2ea] bg-white text-[#303247] hover:bg-[#f1ebf8]",
            isAuthenticating && "cursor-not-allowed opacity-60",
          )}
        >
          <GoogleIcon />
          {isAuthenticating ? "Waiting for Google…" : "Sign in with Google"}
        </button>
        <p className={cn("text-lg", muted)}>
          Only <strong>@{ALLOWED_EMAIL_DOMAIN}</strong> accounts are accepted.
        </p>
      </div>
    </section>
  );
}
