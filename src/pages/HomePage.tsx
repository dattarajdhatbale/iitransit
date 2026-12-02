// ─────────────────────────────────────────────────────────────────────────────
// src/pages/HomePage.tsx
//
// Home: the Post a Ride / Find a Ride choice, account menu, install and theme controls.
// State and handlers come from useApp() (src/app/useAppState.tsx).
// ─────────────────────────────────────────────────────────────────────────────

import { Avatar } from "../components/Avatar";
import { SunIconSmall, MoonIconSmall, BellIcon, Linkedin, FeedbackIcon } from "../components/icons";
import { cn } from "../utils/cn";
import { useApp } from "../app/AppContext";

export function HomePage() {
  const {
    setIsDark,
    isDark,
    installPrompt,
    handleInstall,
    currentUser,
    alerts,
    unreadAlertCount,
    navigate,
    btnMain,
    cardBg,
  } = useApp();

  return (
    <section className="mx-auto flex w-full max-w-6xl animate-rise flex-col">
      <nav className="mb-12 flex items-center justify-between">
        {/* Theme toggle */}
        <button
          type="button"
          aria-label="Toggle theme"
          onClick={() => setIsDark((p) => !p)}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            width: 74,
            height: 36,
            padding: 3,
            borderRadius: 999,
            cursor: 'pointer',
            flexShrink: 0,
            background: isDark ? '#0f172a' : '#e2e8f0',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
            transition: 'background 200ms ease, border-color 200ms ease',
          }}
        >
          {/* knob — slides left (light) or right (dark) */}
          <span style={{
            position: 'absolute',
            left: 3,
            top: 3,
            width: 30,
            height: 30,
            borderRadius: '50%',
            background: isDark ? '#1e3a5f' : '#ffffff',
            transform: `translateX(${isDark ? '38px' : '0px'})`,
            transition: 'transform 200ms ease, background 200ms ease',
            boxShadow: isDark
              ? '0 0 8px rgba(59,130,246,0.35)'
              : '0 1px 4px rgba(0,0,0,0.15)',
          }} />
          {/* sun — left half */}
          <span style={{
            position: 'relative', zIndex: 1,
            width: 34, height: 30,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <SunIconSmall active={!isDark} />
          </span>
          {/* moon — right half */}
          <span style={{
            position: 'relative', zIndex: 1,
            width: 34, height: 30,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <MoonIconSmall active={isDark} />
          </span>
        </button>

        {/* Install App */}
        {installPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
              isDark
                ? "bg-[#7C3AED] text-white hover:bg-[#8B5CF6]"
                : "bg-[#aa82bc] text-white hover:bg-[#9d74b2]",
            )}
          >
            Install App
          </button>
        )}

        {/* Auth area */}
        {currentUser ? (
          <div className="flex items-center gap-3">
            {alerts.length > 0 && (
              <button
                type="button"
                aria-label={unreadAlertCount > 0 ? `Alerts, ${unreadAlertCount} new` : "Alerts"}
                onClick={() => navigate("/alerts")}
                className={cn(
                  "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/50",
                  isDark
                    ? "bg-[#121A2E] text-[#F8FAFC] border border-[rgba(255,255,255,0.06)] hover:bg-[#1a2540]"
                    : "bg-white/80 text-slate-700 border border-[#ddd2ea] hover:bg-white"
                )}
              >
                <BellIcon className="h-5 w-5" />
                {unreadAlertCount > 0 && (
                  <span
                    className={cn(
                      "absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#0B1020]",
                      isDark ? "ring-[#0B1020]" : "ring-white"
                    )}
                  />
                )}
              </button>
            )}

            <button
              type="button"
              aria-label="Open profile"
              onClick={() => navigate("/profile")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/50"
            >
              <Avatar
                photoURL={currentUser.photoURL}
                name={currentUser.displayName}
                email={currentUser.email}
                className="h-9 w-9"
              />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigate("/auth")}
            className={cn("rounded-full px-5 py-2 text-sm font-semibold transition-all", btnMain)}
          >
            Sign In
          </button>
        )}
      </nav>

      <div className="mb-14 text-center">
        <h1 className={cn(
          "mb-0 font-['Space_Grotesk'] font-bold tracking-tighter text-6xl md:text-8xl",
          isDark
            ? "bg-gradient-to-br from-[#a78bfa] via-[#8B5CF6] to-[#7C3AED] bg-clip-text text-transparent"
            : "text-indigo-950"
        )}>
          IITransit
        </h1>
        <p className={cn(
          "mb-10 font-['Inter'] text-base md:text-xl font-normal tracking-normal",
          isDark ? "text-slate-400" : "text-slate-600"
        )}>
          Split the ride. Save the fare
        </p>
      </div>

      <div className="grid gap-5 pb-5 md:grid-cols-2">
        {[
          { label: "Post a Ride", sub: "Offer a ride to others", target: "/post", accent: btnMain },
          { label: "Search Rides", sub: "Find available rides", target: "/search", accent: btnMain },
        ].map(({ label, sub, target, accent }) => (
          <div key={target} className={cn("rounded-3xl p-8 text-center shadow-lg hover:shadow-2xl transition-shadow", cardBg)}>
            <p className={cn("mx-auto mb-7 text-xl md:text-3xl font-semibold", isDark ? "text-[#F8FAFC]" : "text-slate-800")}>{sub}</p>
            <button
              type="button"
              onClick={() => navigate(target)}
              className={cn("rounded-full px-8 py-4 text-2xl font-bold transition-all hover:-translate-y-0.5", accent)}
            >
              {label}
            </button>
          </div>
        ))}
      </div>

      {/* ── Footer ── */}
      <footer className={cn(
        "mt-8 flex flex-row items-center justify-between px-4 py-4 border-t",
        isDark
          ? "border-[rgba(255,255,255,0.06)]"
          : "border-[rgba(100,70,130,0.15)]",
      )}>
        {/* Left — empty for balance */}
        <div className="flex-1 sm:flex-none sm:w-48" />

        {/* Center — attribution */}
        <a 
          href="https://www.linkedin.com/in/dattarajdhatbale/" 
          target="_blank" 
          rel="noopener noreferrer"
          className={`inline-flex items-center justify-center transition-colors shrink-0 ${isDark ? "text-blue-400 hover:text-blue-300" : "text-[#0A66C2] hover:text-[#004182]"}`}
          aria-label="Creator's LinkedIn"
        >
          <Linkedin className="h-5 w-5"/>
        </a>

        {/* Right — feedback button */}
        <div className="flex flex-1 sm:flex-none justify-end sm:w-48">
          <a href="https://forms.gle/tfoRdKjGRmBJkwSM9"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all hover:opacity-90 whitespace-nowrap",
              isDark
                ? "bg-[#7C3AED] text-white"
                : "bg-[#5a3d7a] text-white",
            )}
          >
            <FeedbackIcon />
            / 💡/ 🐛
          </a>
        </div>
      </footer>
    </section>
  );
}
