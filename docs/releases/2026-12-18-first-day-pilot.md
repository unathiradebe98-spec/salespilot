# First-day pilot handoff — 19 December 2026 (SAST)

## Scope and baseline
Existing approved production pilot deployment dpl_EwDS9sZC8kh2t6rf1QTeDqFUwqUm, main 92be96f23f181d89f61ae20983a7aea00a55367b, verified READY. Use https://salespilotza.vercel.app/ for signed-in testing and https://salespilotza.vercel.app/preview/index.html#home for sample-only testing. The requested custom domain still has incorrect DNS; it is not the handoff URL.

Read-only live database aggregates: 2 accounts, 1 confirmed, 2 members with workspaces, 1 confirmed with workspace, no successful sign-in recorded at inspection, zero leads/products/follow-ups. No account was created, modified or impersonated. The confirmed user must privately verify sign-in; if pending, confirm email or use existing recovery flow. Never share credentials.

## First session
Read the pilot guide; sign in with the existing confirmed account. Set a daily goal; create fictional product and customer; record an example visit and sale; add an internal reminder; create a one-time request; edit the example price and inspect Wishlist; test stop-contact and leaderboard opt-in; try install and Data Saver. No messages to real people. Sample previews are distinct from signed-in workspace data.

## Evidence
Baseline main reverified: 59 unit tests, 108 preview checks, approved stylesheet lock, typecheck and Next production build. All five Chromium fixture scripts passed: approved-home (320/390/1440), rehearsal polish, package import, SP05C2 and SP05C3 (320/1440). Retail SQL checks including promotion, role isolation, complaint, stop contact and ranking passed in separate staging rollback transaction. These fixtures are not live personal-account acceptance.

The handoff candidate adds only onboarding copy on the existing privacy page and clarifies the existing sign-in/Profile link. Tests check the guide on both entry points, fictional example and sample fallback, and no viewport overflow. No changes to the approved home layout, data model, auth workflow, middleware, provider configurations, private caching or commercial feature gates.

## Follow-up and release control
R0 incremental. Existing draft PR #31 directory RPC rehearsal stays separate; no scaling migration or runtime change is needed for the initial tester. All prior gates (strict session revocation, tested recovery/restore, privileged RPC review, hosted signed-in/cross-tenant acceptance, final terms/employer authorization, custom domain/auth settings, provider commercial-plan suitability) remain open. No real customer data, commercial operations, automated outreach, payments, AI voice or recruiting. Roll back by reverting the handoff copy PR or restoring prior app deployment; no schema change.
