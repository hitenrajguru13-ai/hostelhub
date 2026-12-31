# HostelHub design and product handoff

This portfolio release includes a public-friendly [UX design case study](docs/HostelHub-UX-Case-Study.pdf); the working Figma source remains private.

## Brand
- **HostelHub** — Arrive. Explore. Belong.
- Dark pine #143E35, warm gold #E7B86B, clean white surfaces and Inter typography.
- The original roof/H doorway logo is in frontend/public/icons/hostelhub-mark.svg. App icons, maskable icon, wordmark and favicon are in frontend/public.
- Startup contains an animated mark + tagline, reduced-motion support and normal app loading; no forced wait.

## Design file
31 desktop and 13 mobile editable DOM-derived screens, preserving text and discrete photographic imagery. Brand foundations and logo are editable Figma objects. Desktop and mobile prototype navigation plus splash-to-sign-in transitions are wired. Mobile prototype vertical-scroll refinement is pending. The actual PWA scrolls and was tested in a real browser. This is an independent V3.3.1 design snapshot, not an automatic bidirectional code sync. V3.4 adds First 48 Hours, Smart Day Planner and multilingual help/request-history screens. V3.5 adds the private-review sign-in, updated guest home/notice board, accessibility guide and reception welcome QR. New screens still need to be added to the Figma design. The editable draft remains private.

App-store concept visuals are illustrative mockups only. They do not imply a listed native app, verified download/rating or Apple/Google approval.

## Installation and release gates
Node 22.12+, then from the root run npm start -- --region=CA --property=hotel (or hostel/residence, CA/IN). Open http://localhost:5001 on the laptop. Actual mobile installation on a physical phone needs a reachable HTTPS deployment. No Apple/Google store submission or public production deployment is claimed. Test real MongoDB persistence, multi-property isolation and configured AI/service licensing before launch.
