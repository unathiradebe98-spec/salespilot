# SalesPilot by Narwhal

Use this repository root for Next.js. The signed-in mobile workspace at /dashboard/pilot shares Supabase customers, tasks and products with /dashboard. Choose Full CRM for quotes, invitations, customer edits and team management. The separate /demo and /preview/index.html pages use sample records only.

## Vercel handoff

1. Import unathiradebe98-spec/salespilot, branch main. Select the repository root and Next.js. Use npm ci and npm run build.
2. Set NEXT_PUBLIC_SUPABASE_URL to https://yndyqxknrkrhujcnqyzw.supabase.co and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the SalesPilot project's current publishable key. Never put a secret or service-role key here. Missing configuration opens the mobile demo.
3. In Supabase Authentication, configure the final site URL and allow the exact /auth/callback URL for each approved domain. Redeploy after changing build variables.
4. Verify sign-in, email confirmation, password recovery, invitations and sign-out on the final domain with test users before customer use. Verify workspace membership and run through the checklist below.

## Retail pilot

An owner or admin adds a product per variant and SKU. Add a fictional customer with a test phone and save their one-time Call request for a Promotion. Set a lower offer price with today's dates. Check Wishlist, review the call, and mark it reached. Repeat with a complaint, withdrawal, changed number and matching sale. Use Refresh for changes made by colleagues. Tasks are internal. No automatic outreach, paid subscriptions, recruiting or AI processing is enabled.

Today counts Visit events for a personal goal. Self-reported sales earn 10 XP each. Every 100 XP increases the level. Weekly ranking starts Monday in South Africa. Global ranking requires a separate opt-in. Only handles and aggregate scores appear on the signed-in board. Do not use self-reports for payouts or employment decisions.

Workspace members share customer records and team activity. Use minimal notes. Stop contact and deletion review block promotional requests for that record. Deletion review needs human handling. This pilot does not implement organisation-wide suppression across duplicate customers or external systems. Confirm employer approval, privacy notices, retention and handling of rights requests before real use. Pilot list limits are 1,000 customers, products and open requests each, 300 tasks and 100 recent events.

## Engineering

Run npm ci, npm run typecheck, node tests/preview.cjs, node --import tsx --test src/features/salespilot-2/utils/*.test.ts, node --import tsx --test tests/sp01.test.ts and npm run build. Use npm run dev for local development with .env.local.

The two SalesPilot migrations dated 17 December 2026 are already applied to the connected database. They extend the existing schema. Historical files alone do not bootstrap a blank database. Do not reapply them. tests/retail.sql is a transaction-only smoke test for an isolated Supabase test database with the existing workspace signup trigger. Run the entire file together. It rolls back its fixtures.

### SP-01.1 draft only

The isolated candidate extends record-level stop/deletion controls with same-workspace
destination suppression and explicit permission review after complaint resolution.
It is not applied to any live database and does not enable messaging. The fixture is not
a complete Supabase schema; do not assume the candidate is ready for deployment.
See [SP-01.1 rehearsal and release gates](docs/engineering/SP-01.1-permission-privacy-rehearsal.md)
for the local-only commands, baseline/candidate evidence, limitations and recovery.
The revised retail SQL smoke requires the candidate migration in an isolated test database;
the original baseline smoke remains in tests/sp011/retail-baseline.sql.

### SP-01.2 draft only

The mobile pilot clears unverified customer actions after a failed refresh or
uncertain save, rejects late review responses and checks current workspace
membership on explicit refresh. Layout and existing features remain unchanged.
The [SP-01.2 acceptance record](docs/engineering/SP-01.2-schema-privacy-application-acceptance.md)
covers read-only application catalog parity, isolated privacy/revocation tests,
synthetic backup recovery, component behavior tests and remaining release gates.
No hosted Auth or production backup acceptance is claimed; no live migration is authorized.

### SP-01.3 draft only

The actual original browser rehearsal reproduced and corrected two misleading
authentication states: invalid-link feedback and unconfirmed sign-out. The
[SP-01.3 release evidence](docs/engineering/SP-01.3-isolated-release-rehearsal.md)
records local Chromium/Next/client fixture acceptance, preservation of the
existing interface, inherited database checks and the proposed retention
procedure. Genuine Supabase Auth/PostgREST, session-revocation semantics and
native production-style synthetic backup restoration remain blocked by missing
isolated tooling. Do not deploy or use real data for the rehearsal.
