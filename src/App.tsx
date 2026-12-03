// ─────────────────────────────────────────────────────────────────────────────
// src/App.tsx
//
// PURPOSE: The app shell: one call to useAppState() for all state and handlers, shared with
//          every page through AppContext, plus the routes and the page background.
//          Pages live in pages/, shared pieces in components/, state in app/useAppState.tsx.
//          No Firestore calls live here — those are in db.ts.
//
// ROUTE MAP (the landing page at / is handled by Root.tsx)
//   /app      → Home: Post a Ride / Find a Ride
//   /auth     → Sign-in page
//   /post     → Post a ride (requires login)
//   /search   → Search rides (requires login)
//   /profile  → User profile and rides (requires login)
//   /alerts   → Watched searches (requires login)
//   /my-rides → Redirects to /profile
// ─────────────────────────────────────────────────────────────────────────────

// The redesign's type and colours (src/styles/ix.css): Onest for headings, JetBrains Mono for
// times and station codes. Loaded with the app, not the landing page.
import "@fontsource-variable/onest";
import "@fontsource-variable/jetbrains-mono";
import "./styles/ix.css";
import { Routes, Route, Navigate } from "react-router-dom";
import { cn } from "./utils/cn";
import { RideCard } from "./components/RideCard";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AlertsPage } from "./pages/AlertsPage";
import { HomePage } from "./pages/HomePage";
import { SignInPage } from "./pages/SignInPage";
import { PostRidePage } from "./pages/PostRidePage";
import { SearchPage } from "./pages/SearchPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AppContext } from "./app/AppContext";
import { useAppState } from "./app/useAppState";

function App() {
  const app = useAppState();
  const {
    isDark,
    currentUser,
    authLoading,
    alerts,
    alertMatches,
    alertsLoading,
    alertsError,
    cardBg,
    heading,
    muted,
    btnMain,
    btnCyan,
    handleShareRide,
    handleRevealContact,
    handleDeleteAlert,
    handleAlertSeen,
    fetchAlertsData,
  } = app;

  return (
    <AppContext.Provider value={app}>
      <main
        className={cn(
          "min-h-screen px-4 py-8 transition-colors duration-300 md:px-10",
          isDark
            ? "bg-[#0B1020] text-[#F8FAFC]"
            : "bg-gradient-to-br from-[#d8cfe3] via-[#cfc3dc] to-[#c4b6d6] text-[#242638]",
        )}
      >
        <Routes>
          {/* ════════════════════════════════════════════════════════════════════
              HOME PAGE
          ════════════════════════════════════════════════════════════════════ */}
          <Route
            path="/app"
            element={
              <HomePage />
            }
          />

          {/* ════════════════════════════════════════════════════════════════════
              SIGN-IN PAGE
          ════════════════════════════════════════════════════════════════════ */}
          <Route
            path="/auth"
            element={
              <SignInPage />
            }
          />

          {/* ════════════════════════════════════════════════════════════════════
              POST A RIDE
          ════════════════════════════════════════════════════════════════════ */}
          <Route
            path="/post"
            element={
              <ProtectedRoute currentUser={currentUser} authLoading={authLoading}>
                <PostRidePage />
              </ProtectedRoute>
            }
          />

          {/* ════════════════════════════════════════════════════════════════════
              SEARCH RIDES
          ════════════════════════════════════════════════════════════════════ */}
          <Route
            path="/search"
            element={
              <ProtectedRoute currentUser={currentUser} authLoading={authLoading}>
                <SearchPage />
              </ProtectedRoute>
            }
          />

          {/* ════════════════════════════════════════════════════════════════════
              USER PROFILE & RIDES
          ════════════════════════════════════════════════════════════════════ */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute currentUser={currentUser} authLoading={authLoading}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* ════════════════════════════════════════════════════════════════════
              WATCHED SEARCHES (ALERTS)
          ════════════════════════════════════════════════════════════════════ */}
          <Route
            path="/alerts"
            element={
              <ProtectedRoute currentUser={currentUser} authLoading={authLoading}>
                <AlertsPage
                  alerts={alerts}
                  alertMatches={alertMatches}
                  uid={currentUser?.uid ?? ""}
                  loading={alertsLoading}
                  error={alertsError}
                  isDark={isDark}
                  cardBg={cardBg}
                  heading={heading}
                  muted={muted}
                  btnMain={btnMain}
                  btnCyan={btnCyan}
                  renderRide={(ride) => (
                    <RideCard
                      key={ride.id}
                      ride={ride}
                      dark={isDark}
                      onShare={handleShareRide}
                      onRevealContact={handleRevealContact}
                    />
                  )}
                  onDelete={handleDeleteAlert}
                  onSeen={handleAlertSeen}
                  onRefresh={() => {
                    if (currentUser?.uid) void fetchAlertsData(currentUser.uid, { fresh: true });
                  }}
                />
              </ProtectedRoute>
            }
          />

          <Route path="/my-rides" element={<Navigate to="/profile" replace />} />

          {/* ════════════════════════════════════════════════════════════════════
              CATCH-ALL WILDCARD ROUTE
          ════════════════════════════════════════════════════════════════════ */}
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </main>
    </AppContext.Provider>
  );
}

export default App;
