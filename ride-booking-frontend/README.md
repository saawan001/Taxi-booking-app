# Rydr — Modern Ride Booking Platform

![Rydr hero banner](assets/hero-banner.svg)

> **Rydr** is the frontend for a ride-booking platform — one React app with three role-based portals: **Customer**, **Rider/Driver**, and **Manager/Admin**. Book a ride on a live OpenStreetMap, track the driver, manage earnings, and run the whole operation from an analytics dashboard.

- **Stack:** React 19 + TypeScript + Vite · Tailwind CSS v4 · React Leaflet + OpenStreetMap
- **State & data:** Zustand · Axios (15s timeout, single-flight token refresh) · React Hook Form + Zod
- **Version:** 1.0.0 · `private: true` in `package.json`
- **Try it without a backend:** Demo mode works with one click — see [Demo Mode](#demo-mode)

**Table of Contents**

- [Overview](#overview)
- [Portals at a Glance](#portals-at-a-glance)
- [System Architecture](#system-architecture)
- [Booking Flow](#booking-flow)
- [Tech Stack](#tech-stack)
- [Features](#features)
- [Quickstart](#quickstart)
- [Demo Mode](#demo-mode)
- [Configuration](#configuration)
- [Project Structure](#project-structure)
- [API Integration](#api-integration)
- [Reliability & Error Handling](#reliability)
- [Deployment](#deployment)
- [Testing & Quality](#testing-quality)
- [Troubleshooting & FAQ](#troubleshooting-faq)
- [Contributing & License](#contributing-license)

<a id="overview"></a>
## 🧭 Overview

Rydr is a single-page application that serves three different users from one codebase. A customer books a ride and watches it on a live map. A driver goes online, accepts requests, and tracks earnings. A manager watches bookings, drivers, payments, and KYC approvals from a desktop analytics dashboard.

**What this repo is — and is not:**

| Area | Status |
|---|---|
| Frontend app | ✅ This repo — React 19 + TypeScript + Vite |
| Backend API | ❌ Not in this repo — it is called over HTTP (see [Configuration](#configuration)) |
| Tests | ❌ No test script and no tests yet |
| CI workflows | ❌ None yet |
| Docker | ❌ None |
| License file | ❌ None yet |

The map uses **free OpenStreetMap tiles** with a minimal CSS treatment. There is no paid map provider and no map API key to configure.

<a id="portals-at-a-glance"></a>
## 🚗 Portals at a Glance

| Portal | Who&nbsp;it&nbsp;is&nbsp;for | What&nbsp;it&nbsp;does |
|---|---|---|
| **Customer** | Passengers | Book a ride, live map & route estimation, driver tracking, payments, saved addresses, support |
| **Rider&nbsp;/&nbsp;Driver** | Drivers | Mobile-first: online/offline, ride requests, active trip, earnings, vehicles, KYC documents |
| **Manager&nbsp;/&nbsp;Admin** | Operations team | Desktop-first: Recharts analytics, customers/drivers, KYC approvals, bookings, vehicles, payments & refunds, coupons, reviews, support, settings |

The Manager portal has **no public signup** — managers are created another way (outside this app).

<a id="system-architecture"></a>
## 🏗️ System Architecture

![Rydr system architecture](assets/system-architecture.svg)

```mermaid
flowchart TD
    A["&nbsp;Customer&nbsp;<br/>Rider&nbsp;<br/>Manager&nbsp;"]
    B["&nbsp;React&nbsp;Router&nbsp;<br/>v7&nbsp;"]
    C["&nbsp;Role-Based&nbsp;<br/>Routes&nbsp;"]
    D["&nbsp;Layouts&nbsp;<br/>Customer&nbsp;<br/>Rider&nbsp;<br/>Manager&nbsp;"]
    E["&nbsp;Pages&nbsp;<br/>+&nbsp;Zustand&nbsp;<br/>Stores&nbsp;"]
    F["&nbsp;Services&nbsp;<br/>Axios&nbsp;Client&nbsp;"]
    G["&nbsp;Backend&nbsp;API&nbsp;<br/>localhost:8000&nbsp;"]
    H["&nbsp;Demo&nbsp;Adapter&nbsp;<br/>Offline&nbsp;Mode&nbsp;"]
    I["&nbsp;RideMap&nbsp;<br/>Leaflet&nbsp;+&nbsp;OSM&nbsp;"]
    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    F --> H
    E --> I
```

**How a request flows:** a page calls a hook (`useBookings`, `useDrivers`), the hook reads a Zustand store and calls a service (`booking`, `driver`, `payment` …), the service goes through the single Axios client in `services/api.ts`, and the client talks to the backend — unless the session is a demo session, in which case `demoAdapter.ts` intercepts it and returns realistic data locally.

<a id="booking-flow"></a>
## 🔄 Booking Flow

```mermaid
flowchart TD
    A["&nbsp;Open&nbsp;<br/>Book&nbsp;Ride&nbsp;"]
    B["&nbsp;Pick&nbsp;Pickup&nbsp;<br/>&amp;&nbsp;Drop&nbsp;"]
    C["&nbsp;Route&nbsp;+&nbsp;<br/>Fare&nbsp;Estimate&nbsp;"]
    D["&nbsp;Choose&nbsp;<br/>Vehicle&nbsp;"]
    E["&nbsp;Confirm&nbsp;<br/>Booking&nbsp;"]
    F["&nbsp;Track&nbsp;Driver&nbsp;<br/>Live&nbsp;Map&nbsp;"]
    G["&nbsp;Trip&nbsp;Done&nbsp;<br/>+&nbsp;Payment&nbsp;"]
    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
```

1. The customer picks pickup and destination with `LocationAutocompleteInput`.
2. The app fetches a route and a fare estimate, and lists vehicle categories.
3. The customer picks a category and confirms — the booking is created through `booking` service.
4. The ride page (`/customer/ride/:id`) shows the driver on the `RideMap` until the trip ends.

<a id="tech-stack"></a>
## 🧰 Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Framework** | React&nbsp;19&nbsp;+&nbsp;TypeScript | Vite build, `tsc -b` |
| **Styling** | Tailwind&nbsp;CSS&nbsp;v4 | Fonts: Inter + Plus Jakarta Sans |
| **Routing** | React&nbsp;Router&nbsp;DOM&nbsp;v7 | Protected / public / role-based routes |
| **Map** | React&nbsp;Leaflet&nbsp;+&nbsp;Leaflet | Free OpenStreetMap tiles, custom pins |
| **State** | Zustand | `authStore`, `bookingStore`, `toastStore` |
| **HTTP** | Axios | 15s timeout, single-flight refresh on 401 |
| **Forms** | React&nbsp;Hook&nbsp;Form&nbsp;+&nbsp;Zod | Schemas in `src/schemas/` |
| **UI** | Radix&nbsp;UI&nbsp;primitives | shadcn-style `components/ui` |
| **Charts** | Recharts | Manager analytics |
| **Errors** | Sentry&nbsp;(@sentry/react) | Optional, strips auth headers before send |
| **Icons** | Lucide | — |

<a id="features"></a>
## ✨ Features

### Customer portal

| Feature | Where |
|---|---|
| **Book&nbsp;a&nbsp;ride** | `/customer/book-ride` — pickup/destination autocomplete, route + fare estimate, vehicle choice |
| **Live&nbsp;tracking** | `/customer/ride/:id` — driver on the `RideMap`, route and ETA |
| **My&nbsp;rides** | `/customer/my-rides` — past and upcoming bookings |
| **Payments** | `/customer/payments` — payment methods and history |
| **Profile&nbsp;&amp;&nbsp;addresses** | `/customer/profile` — saved addresses, personal details |
| **Notifications&nbsp;&amp;&nbsp;support** | `/customer/notifications`, `/customer/support` |

### Rider / Driver portal

| Feature | Where |
|---|---|
| **Online&nbsp;/&nbsp;offline** | `/rider/dashboard` — mobile-first home |
| **Ride&nbsp;requests** | `/rider/requests` — accept or decline incoming rides |
| **Active&nbsp;trip** | `/rider/active-ride` — live trip view |
| **Earnings&nbsp;&amp;&nbsp;history** | `/rider/earnings`, `/rider/history` |
| **Vehicles&nbsp;&amp;&nbsp;KYC** | `/rider/vehicles`, `/rider/documents` — documents for verification |
| **Profile&nbsp;&amp;&nbsp;notifications** | `/rider/profile`, `/rider/notifications` |

### Manager / Admin portal

| Feature | Where |
|---|---|
| **Analytics** | `/manager/dashboard`, `/manager/reports` — Recharts charts |
| **People** | `/manager/customers`, `/manager/drivers`, `/manager/drivers/:id` |
| **KYC&nbsp;approvals** | Driver detail — approve or reject documents |
| **Bookings&nbsp;&amp;&nbsp;vehicles** | `/manager/bookings`, `/manager/vehicles` |
| **Money** | `/manager/payments` — payments and refunds |
| **Growth&nbsp;&amp;&nbsp;care** | `/manager/coupons`, `/manager/reviews`, `/manager/support`, `/manager/settings` |

<a id="quickstart"></a>
## 🚀 Quickstart

**Prerequisites:** Node.js (with npm) and a running backend API — or no backend at all if you only want demo mode.

```bash
# 1. Clone and install
git clone https://github.com/singh-mandeep-seasia/ride-booking-frontend.git
cd ride-booking-frontend
npm install

# 2. Configure (optional — defaults work for local dev)
cp .env.example .env

# 3. Start the dev server — Vite default port 5173
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

| Command | What&nbsp;it&nbsp;does |
|---|---|
| `npm&nbsp;run&nbsp;dev` | Start Vite dev server |
| `npm&nbsp;run&nbsp;build` | `tsc -b && vite build` — typecheck + production build into `dist/` |
| `npm&nbsp;run&nbsp;preview` | Serve the production build locally |
| `npm&nbsp;run&nbsp;lint` | Run ESLint over the repo |
| `npm&nbsp;run&nbsp;typecheck` | `tsc --noEmit` — typecheck without emitting files |

> There is **no test script** — `npm test` does not exist in `package.json`.

<a id="demo-mode"></a>
## 🎭 Demo Mode

No backend? No problem. Demo mode gives you realistic, interactive data in the browser.

1. Go to a login page: `/customer/login`, `/rider/login`, or `/manager/login`.
2. Click **Continue as Demo Passenger**, **Continue as Demo Driver**, or **Continue as Demo Manager**.
3. Explore the portal — bookings, rides, earnings, and analytics are all interactive demo data.

How it works: demo sessions use `demo-access-*` tokens, and `src/utils/demoAdapter.ts` intercepts API calls for those sessions and answers them locally. Real sessions (with a real backend and token) are untouched.

<a id="configuration"></a>
## ⚙️ Configuration

`.env.example` has exactly two variables:

| Variable | Default | What&nbsp;it&nbsp;does |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Base URL of the backend API |
| `VITE_SENTRY_DSN` | *(empty)* | Optional Sentry DSN — leave empty to disable error reporting |

```bash
VITE_API_BASE_URL=http://localhost:8000
VITE_SENTRY_DSN=
```

The `@` import alias points at `./src` (for example `@/components/maps/RideMap`).

<a id="project-structure"></a>
## 🗂️ Project Structure

148 files at `main` head `8291d75`. The shape that matters:

```
ride-booking-frontend/
├── public/
│   ├── _redirects              # SPA fallback for Cloudflare Pages / Netlify
│   └── ...
├── src/
│   ├── App.tsx                 # Router setup
│   ├── main.tsx                # Entry point
│   ├── index.css               # Tailwind v4 + map styles
│   ├── assets/images/          # hero-ride, vehicle-moto/sedan/suv, auth images
│   ├── components/
│   │   ├── common/             # ErrorBoundary, Toast, Modal, Pagination, StatusBadge …
│   │   ├── forms/              # LocationAutocompleteInput
│   │   ├── maps/               # RideMap — custom pins, route & controls
│   │   ├── tables/             # DataTable
│   │   └── ui/                 # Button, Input, Card, Dialog, Switch, Badge, Avatar …
│   ├── constants/
│   ├── hooks/                  # useAuth, useBookings, useProfile, useVehicles,
│   │                           # useDrivers, useDebounce, useLocation, useNotifications
│   ├── layouts/                # CustomerLayout, RiderLayout, ManagerLayout, AuthLayout
│   ├── pages/
│   │   ├── auth/               # Login / signup / forgot-password per portal
│   │   ├── customer/           # Landing, dashboard, book-ride, my-rides, ride/:id,
│   │   │                       # payments, profile, notifications, support
│   │   ├── rider/              # dashboard, requests, active-ride, earnings, history,
│   │   │                       # vehicles, documents, profile, notifications
│   │   └── manager/            # overview, customers, drivers, bookings, vehicles,
│   │                           # payments, reports, coupons, reviews, support, settings
│   ├── routes/                 # ProtectedRoute, PublicRoute, RoleBasedRoute
│   ├── schemas/                # Zod schemas — auth, booking
│   ├── services/               # api.ts + auth, booking, driver, location,
│   │                           # manager, notification, payment, user, vehicle
│   ├── store/                  # authStore, bookingStore, toastStore (Zustand)
│   ├── types/
│   └── utils/                  # cn, formatters, errorHandler, apiError,
│                               # demoAdapter, error normalization
├── .env.example
├── package.json
└── README.md
```

<a id="api-integration"></a>
## 🔌 API Integration

All HTTP goes through one Axios client in `src/services/api.ts`:

- **Base URL:** `VITE_API_BASE_URL` (default `http://localhost:8000`)
- **Timeout:** 15 seconds per request
- **Auth:** the stored token is attached to requests; on a **401** the client runs a **single-flight token refresh** — concurrent 401s share one refresh instead of each firing its own
- **Errors:** responses are normalised by `src/utils/` error helpers (`apiError`, `errorHandler`, error normalisation) so pages get a consistent shape

### Services

| Service | Used&nbsp;by |
|---|---|
| `auth` | Login / signup / forgot-password, token handling |
| `booking` | Route + fare estimate, create booking, ride detail |
| `driver` | Driver profile, requests, active trip, earnings |
| `location` | Location autocomplete and suggestions |
| `manager` | Customers, drivers, KYC, bookings, reports |
| `notification` | In-app notifications |
| `payment` | Payments, methods, refunds |
| `user` | Profile, saved addresses |
| `vehicle` | Vehicle categories and vehicles |

### Routes

**Customer**

| Route | Page |
|---|---|
| `/` | Landing |
| `/customer/login` | Customer login (+ demo button) |
| `/customer/signup` | Customer signup |
| `/customer/forgot-password` | Reset password |
| `/customer/dashboard` | Customer home |
| `/customer/book-ride` | Book a ride |
| `/customer/my-rides` | Ride history |
| `/customer/ride/:id` | Live ride tracking |
| `/customer/payments` | Payments |
| `/customer/profile` | Profile & saved addresses |
| `/customer/notifications` | Notifications |
| `/customer/support` | Support |

**Rider / Driver**

| Route | Page |
|---|---|
| `/rider/login` | Rider login (+ demo button) |
| `/rider/signup` | Rider signup |
| `/rider/forgot-password` | Reset password |
| `/rider/dashboard` | Rider home (online/offline) |
| `/rider/requests` | Incoming ride requests |
| `/rider/active-ride` | Active trip |
| `/rider/earnings` | Earnings |
| `/rider/history` | Trip history |
| `/rider/vehicles` | Vehicles |
| `/rider/documents` | KYC documents |
| `/rider/profile` | Profile |
| `/rider/notifications` | Notifications |

**Manager / Admin**

| Route | Page |
|---|---|
| `/manager/login` | Manager login (+ demo button, no public signup) |
| `/manager/dashboard` | Operations overview |
| `/manager/customers` | Customers |
| `/manager/drivers` | Drivers |
| `/manager/drivers/:id` | Driver detail & KYC |
| `/manager/bookings` | Bookings |
| `/manager/vehicles` | Vehicles |
| `/manager/payments` | Payments & refunds |
| `/manager/reports` | Reports & analytics |
| `/manager/coupons` | Coupons |
| `/manager/reviews` | Reviews |
| `/manager/support` | Support tickets |
| `/manager/settings` | Settings |

<a id="reliability"></a>
## 🛡️ Reliability & Error Handling

- **Single-flight refresh:** a 401 triggers one token refresh, shared by all in-flight requests — no refresh storms.
- **Normalised errors:** API errors are normalised before they reach a page, so toasts and error states behave the same everywhere (`ErrorBoundary`, `ErrorState`, `EmptyState`).
- **Sentry (optional):** when `VITE_SENTRY_DSN` is set, `@sentry/react` reports frontend errors — and **strips auth headers before sending**, so tokens never leave the browser in a report. Leave the DSN empty to disable it entirely.
- **Map fallback:** the `RideMap` works with the free OpenStreetMap tile server; there is no map key that can expire or be rate-limited by a paid provider.

<a id="deployment"></a>
## ☁️ Deployment

**Cloudflare Pages** (the setup this repo is built for):

| Setting | Value |
|---|---|
| **Production&nbsp;branch** | `main` |
| **Build&nbsp;command** | `npm run build` |
| **Output&nbsp;directory** | `dist` |
| **Env&nbsp;vars** | `VITE_API_BASE_URL` (+ optional `VITE_SENTRY_DSN`) |

Connect the repo in Cloudflare Pages, set the branch, build command, and output directory above, and add the environment variables. `public/_redirects` provides the SPA fallback so deep links (for example `/customer/book-ride`) work on refresh — the same file also works on Netlify.

<a id="testing-quality"></a>
## ✅ Testing & Quality

Honest status, as of `main` head `8291d75`:

- **Tests:** none — there is no test script in `package.json` and no test files in the repo.
- **Typecheck:** `npm run typecheck` (`tsc --noEmit`) — the build (`npm run build`) also runs `tsc -b` first, so a type error fails the build.
- **Lint:** `npm run lint` (`eslint .`).

If you add tests, the natural first targets are the fare/route formatting in `src/utils/formatters.ts` and the demo adapter in `src/utils/demoAdapter.ts` — both are pure functions with no UI attached.

<a id="troubleshooting-faq"></a>
## ❓ Troubleshooting & FAQ

<details>
<summary><strong>The app loads but every request fails — what do I check first?</strong></summary>

Check `VITE_API_BASE_URL` in your `.env`. The default is `http://localhost:8000` — if your backend runs somewhere else (or not at all), real API calls will fail. For a backend-free look, use demo mode instead (see <a href="#demo-mode">Demo Mode</a>).
</details>

<details>
<summary><strong>Do I need a map API key?</strong></summary>

No. The map uses free OpenStreetMap tiles. There is no map key anywhere in the configuration — the old README's mention of CartoDB was wrong.
</details>

<details>
<summary><strong>How do I log in as a manager?</strong></summary>

Use `/manager/login`. There is no public manager signup — managers are created outside this app. In demo mode, use **Continue as Demo Manager**.
</details>

<details>
<summary><strong>Why does the map look grey / minimal?</strong></summary>

That is intentional: the `RideMap` applies a minimal CSS treatment to the OpenStreetMap tiles. Switch the tile style in the map controls if your build offers it.
</details>

<details>
<summary><strong>Where do I put the backend URL for production?</strong></summary>

In Cloudflare Pages, set the `VITE_API_BASE_URL` environment variable for the production deployment (see <a href="#deployment">Deployment</a>). It is baked in at build time — changing it needs a rebuild.
</details>

<details>
<summary><strong>Is the <code>feat/map-ui-redesign</code> branch in this README?</strong></summary>

No. That branch (ETA badges, top-down car icons, tile styles) is **not merged into `main`** yet, so this README describes the `RideMap` as it is on `main`: custom pins, route, and controls.
</details>

<a id="contributing-license"></a>
## 🤝 Contributing & License

- **Contributing:** open an issue or a pull request against `main`. Keep changes focused, run `npm run typecheck` and `npm run lint` before pushing, and do not commit generated files or secrets (`.env` is not in the repo — only `.env.example`).
- **License:** there is **no license file** in this repo yet — all rights reserved by default until one is added.

---

*Rydr — Modern Ride Booking Platform · React 19 + TypeScript + Vite · Customer, Rider & Manager portals · OpenStreetMap*
