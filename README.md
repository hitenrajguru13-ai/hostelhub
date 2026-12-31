# HostelHub V3.5

**Arrive. Explore. Belong.**

HostelHub is a hospitality and newcomer companion for hostels, hotels and student residences. It combines responsive guest and staff workspaces, arrival planning, local guides, property updates, accessibility information, transit, activities and service requests.

**Product direction and requirements by Hiten Rajguru.** An evolution of Hiten's earlier Hostel Management System; design, implementation, documentation and technical verification were AI-assisted.

![Guest dashboard in the fictional local preview](docs/screenshots/guest-desktop.png)

## Explore the project

- [Open HostelHub](https://hitenrajguru13-ai.github.io/hiten-rajguru-portfolio--1-/hostelhub-demo/) — choose Guest or Administrator, navigate the real React interface and make temporary changes to fictional property records. No additional account or backend is needed; fictional property records reset on refresh. Toronto city weather comes from the public Open-Meteo model forecast (when available), and the transport page links to TTC’s official real-time vehicle map.

- [UX design case study (62 pages)](docs/HostelHub-UX-Case-Study.pdf) — design decisions, personas, journeys, reference screens, implementation and verified technical checks. Personas and proposed research are illustrative; no participant outcomes are claimed.
- [Mobile guest overview](docs/screenshots/guest-mobile.png), [accessibility guide](docs/screenshots/accessibility-mobile.png) and [administrator welcome card](docs/screenshots/admin-welcome-card.png) — actual local preview captures using fictional data.
- [Design notes](DESIGN.md) and [development pilot guide](V2-PILOT-README.md).

## Build the static browser demo

The public browser edition uses the same React UI and local preview validation logic, adapted to a per-page in-memory API. Real authentication, database, external AI, in-app live transit feed, service-worker installation and actual calls/email are disabled. The public portfolio edition fetches only Toronto’s approximate city weather from the free non-commercial Open-Meteo endpoint and links directly to the official TrackTTC live tracker. It does not send guest details or device location to weather services. Never enter real guest information. Build it separately without changing the production frontend:

```bash
npm --prefix frontend ci
node scripts/build-browser-demo.mjs
```

Serve the generated `browser-demo-dist/` directory from any static web server. The portfolio hosts it under `hostelhub-demo/`. The back-to-case-study link is relative to that location.

## Try the safe local preview

Install **Node.js 22.12 or newer**, clone or download the repository, and open the project folder in a terminal:

```bash
npm run preview
```

Visit **http://localhost:5002** and choose **Explore as guest** or **Explore as administrator**. This local-only tool builds and serves the React interface against temporary fictional in-memory records. No MongoDB, real account, live weather or transport requests, external AI key or external messages are required. The first build may need Internet access to install dependencies. Use fictional details only; stop with Ctrl+C. Server changes reset when stopped; local checklist marks may persist on the device.

### Run the separate database-backed development pilot

```bash
npm start -- --region=CA --property=hotel
```

Visit **http://localhost:5001** when the server is ready. This path attempts an isolated temporary MongoDB demonstration and may download the database binary. Use [the pilot guide](V2-PILOT-README.md) for configuration and the intentionally public fictional demo accounts. Persistent MongoDB setup, multi-property isolation, real account provisioning, production security and provider licensing still require validation. The bare Docker image is not a public service; the included Compose demo publishes its port to localhost only.

## What is implemented

- Separate responsive guest and property-team workspaces.
- First 48 Hours checklist, optional-interest day planner, local guide and facilities.
- Guide-based multilingual assistance, human reception handoff and recorded service request status (no live chat).
- Published notices, reported accessibility information and validated welcome URL/print card.
- Configurable property and region settings, front desk operations and optional food quality/waste records.
- Real transport and weather adapters are separate from preview fixtures; where unsupported, official operator links and unavailable states replace claims of live tracking.
- PWA interface and public-only offline cache. A separate phone requires a reachable trusted HTTPS deployment; this is not a native app-store listing.

## Technical verification

React + Vite, Node.js + Express, MongoDB/Mongoose, CSS and local fixture API. The V3.5 implementation passed 125 automated tests and a production frontend build; local/browser preview checks use fictional records. Real MongoDB startup previously failed in the development environment, so production persistence and tenancy are not represented as tested. The user-research plan has not yet been conducted.

To run tests locally, install project/frontend/backend dependencies as described in the pilot guide and run `npm test`. The browser smoke script `npm run test:preview` additionally requires Playwright and Chromium.

## Important limitations

Published as portfolio source, not a hosted property management service or production-ready commercial release. Never expose the seeded demo credentials on the public Internet and never enter actual guest or staff personal information. No payment processing, reservation engine, emergency monitoring, guaranteed live feeds, independently verified accessibility certification or live staff chat. Provider licensing and deployment security must be reviewed for real use. Images are generated representative travel scenes, not actual property photographs.

See [data source and licensing notes](V2-PILOT-README.md#data-source-and-licensing) for third-party services.
