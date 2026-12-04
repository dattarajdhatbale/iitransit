# IITransit

A ride-sharing web app for IIT Bhubaneswar students to coordinate shared cabs and autos to transit hubs.

**Live:** https://iitransit.vercel.app (the landing page; the app itself is at [`/app`](https://iitransit.vercel.app/app))

---

## Demo

A walkthrough of the app (recorded before the landing page was added):

[![Watch the Demo](https://img.youtube.com/vi/U10DvnTRGu4/0.jpg)](https://www.youtube.com/watch?v=U10DvnTRGu4)

## Overview

Students at IIT Bhubaneswar frequently travel between campus and transit hubs — the railway stations, airport, and bus terminal — at similar times. Coordinating a shared cab or auto previously relied on informal WhatsApp messages with no structured way to find ride partners.

IITransit provides a simple, focused interface: post a ride you are offering, or search for one that matches your route and date. Authentication is restricted to institutional accounts, so every user on the platform is a verified IIT BBS student.

---

## Key Features

- **Institute-only access** — Sign-in is restricted to `@iitbbs.ac.in` Google accounts. No manual verification required; the OAuth domain check is enforced at the authentication and database layers.
- **Post a ride** — Share departure location, destination, date, time, vehicle type, available seats, total fare, and an optional note (e.g. flexible timing, luggage space).
- **Search rides** — Filter by route and date. A transit hub must be specified in every search to prevent bulk contact exposure.
- **Watched searches & alerts (`/alerts`)** — Watch any route and date with a single click from empty or populated search results. A navbar bell shows an unread badge when matching rides have been posted. Matches are checked when the app opens, on the alerts page, and when you come back to the app (at most every 15 minutes), so there is no server and no push notification.
- **Search-to-post conversion** — If a search returns zero rides, a 1-click "Offer This Ride Instead" action redirects to `/post` with the route and date prefilled.
- **User profile & contact autofill (`/profile`)** — Save a default WhatsApp/phone number in your profile (with automatic `+91`/`0` stripping and Indian mobile regex validation) so it auto-populates when posting future rides.
- **Private phone numbers** — A ride's number is stored apart from the ride, so searching never downloads anyone's contact. "Show Contact" records a reveal and then opens a WhatsApp link; each student can reveal up to 10 numbers in 24 hours.
- **My Rides & numbered pagination** — Manage posted rides: cancel a ride, or adjust available seats as people join. Rides are grouped into upcoming and past with clean numbered pagination across ride histories and search results.
- **Campus fuzzy matching** — Searching from any campus location (RHR, BHR, MHR, L-Gate, Main Gate) returns rides departing from any campus location to the same transit hub, since the walking distance between hostels is negligible.
- **Shareable ride links** — Every ride card has a share button that opens the device's native share sheet. Generates a deep link (`/search?id=...`) that opens the app focused on that specific ride, with a highlight animation.
- **Smart nudge** — When a seeker reveals a poster's contact info, the poster sees a dismissible banner on My Rides reminding them to update availability if their ride is now full.
- **Auto-updating PWA** — Installable on Android and desktop via Chrome with offline shell caching, background service worker auto-updates, and automatic stale cache cleanup.
- **Dark / light mode** — Persisted across sessions via localStorage.
- **Feedback & bug reporting** — Linked in the footer (`/ 💡/ 🐛`) to a branching feedback and bug triage form.

---

## Landing Page

The home page introduces IITransit to students who haven't used it yet. It opens with a scroll-driven intro: an illustrated scene of students leaving campus for the station, in which a shared car picks them up and drives the route as you scroll, ending on "Find your ride-mates on IITransit." Short sections follow: the batch-group problem, the destinations, how it works, what happens when nobody is going yet, an FAQ, and a closing link into the app.

- **Who sees it** — New visitors on `/`. Anyone who has used the app signed in on this device, and the installed app, goes straight to `/app`, but only when `/` is the first page of the visit, so pressing Back from the app still shows the page and section links like `/#faq` always work. `/about` always shows it.
- **Motion** — The intro follows the scroll, and each section's animation plays once as it comes into view. Both start off when the system asks for reduced motion, and a Motion switch on the page turns them on or off and remembers the choice. With Motion off, everything shows in its final state.
- **Real app screens** — The phones show the app's own screens, built from its components and styles (Home with the Leaving soon board, Find a ride, Post a ride, a ride card whose Show contact works, and the empty search), so they always match the app. They use the opposite theme to the page so they stand out (the light theme on the dark How it works band). Names and the number are made up, and example dates are computed from today, so the screens never look stale.
- **Kept apart from the app** — The landing page and the app load as separate bundles: the page never downloads Firebase, and the app never downloads the animation library.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite 7 |
| Routing | React Router |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Database | Cloud Firestore (Firebase) |
| Authentication | Firebase Authentication (Google OAuth) |
| Deployment | Vercel |
| PWA | vite-plugin-pwa |
| Animation | GSAP 3 with ScrollTrigger (landing page only) |
| Fonts | Inter (text), Onest (headings), JetBrains Mono (times and codes) and Bricolage Grotesque (the IITransit wordmark), all self-hosted via Fontsource |
| Testing | Vitest |

---

## Architecture and Engineering Decisions

**No custom backend & hardened security rules.** The app reads and writes directly to Firestore from the client, so `firestore.rules` is the real security layer, not the UI. It enforces `@iitbbs.ac.in` sign-in with a verified email; a new ride must carry the poster's own uid, email and name, use known places, a sensible date, seats and fare, and only the app's fields; afterwards the poster can only change the available seats or cancel.

**Date-scoped queries for read quota optimization.** Instead of scanning the entire future rides collection, searches execute single-field equality queries on the `date` string (`getRidesByDate`) and filter upcoming departures in memory. This minimizes Firestore read consumption and requires zero manual composite indexes. Search and watched searches ask only for active rides at the searched transit hub on that date (`routeQuery.ts`), so a busy day's other routes aren't downloaded; if Firestore ever asked for an extra index, the query falls back to the whole date. A one-minute in-memory cache (`ttlCache.ts`) shares each date's rides between Search, Watch this search and Watched Searches, so the same rides aren't downloaded twice in a row; the Refresh buttons bypass it, and posting, cancelling or changing seats clears it.

**Network time synchronization (clock skew compensation).** An internal utility (`timeUtils.ts`) pings the origin via a lightweight zero-cache `HEAD` request to read the server's authoritative `Date` header and compute client-to-server clock offset. Every "now" in the app uses it, so a phone with a wrong clock can't post in the past or misjudge which rides have departed.

**Deterministic alert IDs & rate limiting.** Watched search alerts use deterministic composite IDs (`uid_date_from_to`) to prevent duplicate watches at the database level, paired with a 5-alert cap per user and a 15-minute notification cooldown.

**Contact privacy without a server.** Each ride's number lives in `rideContacts/{rideId}`, written in the same batch as the ride and never listable. "Show Contact" writes one batch: a `reveals/{uid}_{rideId}` record, `contactClicks + 1` on the ride, and `+1` on the student's `revealQuota`. The rules check all three together, so a number can only be read after a recorded reveal, each student counts once per ride, and nobody can reveal more than 10 numbers in 24 hours.

**Domain-restricted authentication.** Firebase Auth handles Google sign-in, and `onAuthStateChanged` enforces the `@iitbbs.ac.in` domain check on every session resolution — not just at login. Any session from an outside account is immediately signed out.

**Soft deletes.** Hard deletes are denied in `firestore.rules` (`allow delete: false` on rides). Cancelled rides set their `status` field to `"cancelled"`, preserving history and auditability.

**Duplicate submission guard.** A `useRef` flag is set synchronously at the start of the post handler, preventing repeated submissions on slow connections before React's async state update takes effect.

**Scroll intro as a pure function.** GSAP animates a plain state object, never the DOM. A pure `computeFrame` function turns that state into transforms and opacities, and a small applier writes them to the SVG and restores every attribute it touched when Motion is turned off or the page is left. Because the timeline never touches the DOM, unit tests run the whole intro at any scroll position, in both directions. The route maths (positions and turns along hand-drawn Bézier paths) is plain TypeScript and tested the same way.

**Generated scenes.** The intro's desktop and mobile scenes and their route geometry are generated from the approved artwork by `design/intro-art/tools/make_scenes.py`, so an art change is one re-run instead of hand edits to React components.

**The view stays put.** The intro is pinned while it plays, which adds scroll distance below it. When the pin is added, removed or resized (Motion toggled, phone rotated), `scrollMapping.ts` moves the scroll position so the reader keeps looking at the same thing.

**Separation of concerns.** Firestore operations live in `db.ts`, domain utilities in `utils/` (`alertUtils.ts`, `profileUtils.ts`, `revealUtils.ts`, `timeUtils.ts`, `dates.ts`, `ttlCache.ts`, `rideDisplay.ts`, `routeQuery.ts`, `pageWindow.ts`), type definitions in `types.ts`, and Firebase initialisation in `firebase.ts`. App state and handlers live in `app/useAppState.tsx` and reach each page through `AppContext`; each screen is one file in `pages/`, reusable UI in `components/`, and `App.tsx` only wires up the routes.

---

## Running Locally

```bash
git clone https://github.com/dattarajdhatbale/iitransit.git
cd iitransit
npm install
```

Create a `.env.local` file in the project root with your Firebase project credentials:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

These values are available from the Firebase Console under Project Settings → Your apps → Web app config.

```bash
npm run dev
```

The landing page will be available at `http://localhost:5173` and the app at `http://localhost:5173/app`. To test on a mobile device on the same network, use the Network URL printed in the terminal.

Once you have signed in, `/` takes you straight to the app; open `/about` to see the landing page. On the dev server, `/about?debug` draws the intro's route geometry over the scene.

Other scripts:

```bash
npm test            # unit tests (Vitest)
npm run typecheck   # TypeScript check, no output when it passes
npm run build       # production build in dist/
```

> Note: Sign-in requires a Google account with an `@iitbbs.ac.in` domain. Testing authentication locally requires adding `localhost` to the Authorized Domains list in Firebase Console → Authentication → Settings.

---

## Project Structure

```
src/
  main.tsx             React entry point
  Root.tsx             Top-level routing: landing page or app, loaded lazily
  rootRoute.ts         The rules for which page a URL shows (tested)
  returningUser.ts     Remembers a sign-in on this device, so "/" can skip the landing page
  lazyWithReload.ts    Lazy loading that reloads once if a chunk is missing after a deploy
  installPrompt.ts     Captures the PWA install prompt from the first page loaded
  theme.ts             Shared light/dark theme helpers
  App.tsx              App shell — routes, page background, and the AppContext provider
  app/
    useAppState.tsx    All app state, effects and handlers (auth, posting, search, alerts, profile)
    AppContext.ts      Shares that state with every page through useApp()
  constants.ts         Allowed email domain, locations, vehicle labels, page sizes
  pages/
    HomePage.tsx       Greeting, your next ride, Post / Find a ride, Leaving soon, install banner
    SignInPage.tsx     Google sign-in for @iitbbs.ac.in accounts, with in-page messages
    PostRidePage.tsx   Post a ride: route, date and time, vehicle, seats, fare split, number, notes
    SearchPage.tsx     Search, results, shared-ride links, and watching a search
    ProfilePage.tsx    Your number and Sign out; upcoming rides as tickets, past rides as stubs
    AlertsPage.tsx     Watched searches and their matching rides (checked at most every 15 min)
  components/
    RideCard.tsx       One ride: someone else's (Show contact), your upcoming ticket, or a past stub
    PageHeader.tsx     Every page but Home: back button and title
    Footer.tsx         Send feedback · LinkedIn (on Home only)
    TopBar.tsx         Theme toggle, IITransit, the watched-searches bell and your avatar
    RoutePicker.tsx    Campus place + transit hub tiles, with the swap button
    LeavingSoon.tsx    Home's board of the next rides with a free seat (cached on the device)
    BoardRow.tsx       One row of that board (also drawn on the landing page)
    DateField.tsx      Date/time field shown the Indian way; opens the phone's own picker
    Pager.tsx          Page numbers for long lists
    ProtectedRoute.tsx Sends signed-out visitors to the sign-in page
    Avatar.tsx         User avatar with profile link and initials fallback
    ixIcons.tsx        The app's icon set (one stroke style, sized in px)
  firebase.ts          Firebase app initialisation
  db.ts                All Firestore reads, writes, and atomic updates
  types.ts             TypeScript interfaces for Ride, SearchAlert, UserProfile, etc.
  index.css            Tailwind, base page styles and the page-entrance animation
  styles/
    ix.css             The app's design: light and dark colour tokens and component styles
  utils/
    alertUtils.ts      Search and watched-search matching, deterministic IDs, and cooldown logic
    revealUtils.ts     Show Contact daily limit (10 reveals in 24 hours)
    profileUtils.ts    Phone sanitization, validation, and pagination helpers
    timeUtils.ts       Server clock offset sync via HTTP HEAD Date header
    ttlCache.ts        One-minute cache that stops the same rides being downloaded twice
    rideDisplay.ts     How a ride is shown: station codes, status, seats, fare split, Indian dates
    routeQuery.ts      Which rides to fetch: only those at the searched transit hub
    pageWindow.ts      Which page numbers to show
    homeDisplay.ts     Home's greeting and the Leaving soon board's rows and saved copy
    dates.ts           "Now" and today's date, from server-corrected time
    cn.ts              Tailwind class merger utility
  landing/
    LandingPage.tsx    The landing page: owns theme, Motion and scene state
    useLandingMotion.ts  Plays each section's animation once as it scrolls into view
    intro/             The scroll intro: timeline, frame applier, route maths, scroll mapping
    scenes/            Desktop and mobile scenes and their geometry (generated)
    sections/          One component per section, plus landing.css
    parts/             Shared pieces: phone frame, the app's screens (AppScreens.tsx), example dates
    styles/            The intro art's colour theme (generated)
design/intro-art/      Source artwork; tools/make_scenes.py generates the scenes
firestore.rules        Security rules: who may read and write what, and what a valid ride, reveal and quota look like
```

---

## Future Improvements

* **Multi-college support** — Domain detection at sign-in to load college-specific location data from Firestore, enabling the same codebase to serve multiple institutions.
* **Ride editing** — Allow the poster to update departure time, vehicle type, or notes after posting without cancelling and reposting.
* ~~**React Router migration** — Replace the current multi-HTML file routing with a proper SPA router.~~
* ~~**Watched search alerts** — Allow students to subscribe to a route/date and receive in-app unread match badges when matching rides are posted.~~
* ~~**Saved contact autofill** — Let users save a default phone number in their profile to auto-populate future ride posts.~~
* **In-app notifications** — Replace remaining `alert()` calls with a toast notification system.
* **AI-assisted location validation** — When onboarding a new college, use an LLM to verify that submitted campus and transit locations are geographically accurate before they go live.

---

## Feedback

IITransit is actively maintained and improved based on student feedback.
If you have a bug report, feature request, or suggestion, I'd really appreciate hearing from you:

**[💡 Ideas / 🐛 Bugs — Submit Feedback](https://forms.gle/tfoRdKjGRmBJkwSM9)**
