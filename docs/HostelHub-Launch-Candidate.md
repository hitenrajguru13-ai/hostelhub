# HostelHub launch candidate, not released
The existing public portfolio walkthrough and interactive browser edition remain unchanged. The real React/Express application requires a durable MongoDB, HTTPS hosting, separately provisioned owner credentials and production authorization tests. This candidate is not a multi-tenant commercial SaaS release.

## Zero-cost single-property pilot
- Render free Web Service linked to this candidate branch; use the build/start and health-check settings in render.yaml. The service sleeps after inactivity, so the first visit can be slow. Do not select a paid plan.
- MongoDB Atlas Free cluster, a new application database, an application database user limited to that database, and restricted network access for the hosting provider. An anonymous temporary Atlas QA cluster is not a permanent service.
- Set MONGO_URI and bootstrap owner email/password using Render's secure environment configuration. Set a random JWT_SECRET (Render generates one), use the Render HTTPS origin, and keep ENABLE_DEMO_SEED=false.
- After the first successful owner sign-in, remove both bootstrap secrets from the service and redeploy. The owner password remains hashed in the database; account provisioning never resets an existing account. Guest/staff accounts are created by the owner in Accounts & Staff Directory, not by unrestricted public registration. Do not publish owner or guest passwords in the portfolio.
- No real property or guest data until security/persistence verification and the real operator's approval. Do not publish unrestricted admin access.

## Live data and readiness gates
TTC's official surface-vehicle feed updates every 30 seconds while the transportation view is visible. Only recent vehicle reports count as current; stale/unavailable feeds must be labelled, never replaced with fabricated positions. Toronto buses and streetcars only (not subway trains). Weather requires configured coordinates and the licensed API or another verified, appropriate weather source. No paid weather plan or external AI key is required for the TTC functionality. Use the existing guide-based multilingual concierge until an owner explicitly configures an external AI service.

Before changing the portfolio's live link:
1. Pass unit tests and a production frontend build.
2. Verify a real, separate database and check guest, admin, and unauthorized access, duplicate account handling and record isolation.
3. Confirm notices, rooms and service requests persist across a full server restart.
4. Verify current TTC data from the actual hosted backend, fresh/old/unavailable states, and official source attribution. Test real desktop and mobile guest and admin UI and complete guest/administrator sign-in and sign-out.
5. Verify the free hosting URL, cold start, no paid billing, HTTPS, no exposed secrets or public admin, and clear communication of any limitations.
6. Only when all required checks pass, add a clearly identified real app link to the portfolio through a scoped pull request.
