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

Run npm ci, npm run typecheck, node tests/preview.cjs, node --import tsx --test src/features/salespilot-2/utils/*.test.ts and npm run build. Use npm run dev for local development with .env.local.

The two SalesPilot migrations dated 17 December 2026 are already applied to the connected database. They extend the existing schema. Historical files alone do not bootstrap a blank database. Do not reapply them. tests/retail.sql is a transaction-only smoke test for an isolated Supabase test database with the existing workspace signup trigger. Run the entire file together. It rolls back its fixtures.

## Approved-layout pilot integration — 18 December 2026

The signed-in default uses the reviewed SalesPilot Home, sidebar, bottom navigation, and typography. The classic workspace remains available with /dashboard/pilot?layout=classic. Original public preview stays fictional. Academy and Talent link to labelled sample walkthroughs until their paid and recruitment features exist. No automatic outreach, website monitoring, payments, AI recordings or hiring decisions are activated. Import is available only for an exact approved catalogue configured on the server.

The duplicate-contact migration was applied as 20261218132611 after a rollback-only test; the same test passed afterward. Existing historical stop events numbered zero at installation. Suppression is scoped to a workspace, with no external-message enforcement. Do not treat this as proof of full public/commercial readiness. The SP-01.5 hosted session-revocation and restore concerns remain open; its review-only SQL was not applied. Use fictional contacts during rehearsal, confirm consent and employer permission before real customer use. No automatic Vercel production deployment is enabled.

Checks: 53 unit tests, 108 inherited preview checks, original stylesheet lock, typecheck, production build, isolated browser checks of the signed-in routes at 320/390/1440, simulated save and reload, importer selection/role guard, quote reactions and private offline install fallback. Run tests with node --import tsx --test tests/*.test.ts src/features/salespilot-2/utils/*.test.ts and node tests/preview.cjs; see tests/*-browser.py for simulated-backend checks.
