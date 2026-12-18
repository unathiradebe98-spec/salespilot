# SP-05A–F — R0 efficiency release candidate
18 December 2026, SalesPilot by Narwhal. Base main: 7859be861acf5c383a064f212c945fe2aa8e2f45.

## A — read-only baseline and process
- Original preview CSS SHA-256 unchanged: 4920316868707ff80b9445901cc45e67cbeb23f496762ec785b9a66bf9aab701.
- Actual original image 2,719,039 bytes, 1672×941. Local baseline Next build /dashboard/pilot First Load JS 164 kB (build output, not a mobile wire-byte measurement). Standard refresh performs 10 reads plus optional history; existing single-flight guard kept. Workspace list limits 1,000 contacts/products/open requests, 300 tasks and 100 events.
- Live SalesPilot Supabase read-only aggregate: database 13,244,083 bytes; public user relations 671,744 bytes; zero public base tables without RLS. Estimated live tuples at observation: 2 memberships, 2 organizations, 2 profiles, 0 leads/products/events/requests. No personal rows read. No schema/data mutations. Public standard-runner-only checks; cancel redundant checks; no artifacts, paid plans, scheduled CI or automatic Vercel deployment. Local fixture-only verify/build complete.

## B — cache and media
- Normal photo 253,012 bytes at original dimensions (90.69% less); full-size PSNR 36.72 dB against original. Data Saver 46,702 bytes at 720×405 (98.28% less than original), PSNR 34.07 dB versus resized reference. Same crop/gradient, untouched base stylesheet; original PNG retained as reference/fallback but not downloaded by tested modern Chromium Academy.
- Exact two versioned public WebP assets get immutable cache headers; never cache private data or dynamic consent/price/HTML. Browser tests explicitly confirmed signed-in no-store response and offline worker still caches only reconnect page. No new background polling or video autoplay.
- Actual Chromium fixture browser resource timing at 320, 390, 1440px: cold normal 253,012 encoded bytes, lite 46,702 encoded bytes, warm lite transferSize 0. This proves the image savings, not app-wide data savings or provider bandwidth/billing.

## C — payload reduction
- Narrowed queue/history projection and event/goal detail columns; actual hosted SQL validated all requested columns with limit zero, no row reads. Retains all rendering and revalidation fields and full refresh on mutations. Synthetic JSON test proves smaller representative queue response. Avoid adding indexes on an almost-empty database merely because advisor suggests them.
- Remaining: measured realistic fixture load, server-authoritative pagination/search with customer picker and duplicate lookup parity, safe selective refresh, count query and global leaderboard growth, full CRM projection/error-state audit. Request-count reduction not claimed.

## D — terms and privacy
- Pilot notice/acceptable use/privacy page added on login and profile; explicitly fictional customer records, no real marketing, no active paid subscriptions or recruiting. Final terms remain draft; need verified legal operator, contact, retention, cross-border/processor/privacy basis, employer authorization and legal review. Versioned server-side legal acceptance and marketing-specific consent must be implemented after documents are approved. Not a POPIA compliance certification.

## E — security and recovery
- Hosted read-only advisors: 2 private RLS/no-policy informational notices (intentional default deny pending review), 5 authenticated security-definer RPC warnings, 1 leaked-password-protection warning; 17 unindexed FKs and 6 unused indexes informational. Do not blindly revoke grants or drop indexes. See https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable and https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection. No new privileges, RLS changes, or config changes. Prior PR #20 isolated revoked-session and native restore evidence remains; hosted pre-request hook compatibility, Storage/other-service coverage, genuine restored Auth/REST startup, cross-tenant acceptance and recovery still release blockers.

## F — verification and release control
- 57/57 unit tests, 108/108 inherited static preview checks, base stylesheet lock, typecheck, production build with fixture environment. Candidate First Load JS /dashboard/pilot 164 kB. Same UI shell 320/390/1440: all core routes, customer fixture creation/reload and preselected follow-up, permission history, Data Saver, privacy notice and no-store. Importer 320/1440: preview no writes, selected package only, promotion/stock and reload, signed-out/consultant refusal. Offline and installation 320/1440, quote reactions and no-repeat, no installability errors. Mock backend tests, not a hosted signed-in proof.
- Commercial release remains blocked. No real outreach, fees, or customer-data operation enabled. Do not interpret the engineering candidate as comprehensive SP-05 acceptance. Use rollback to prior Git commit or previous Vercel deployment for app-only recovery; no schema change to reverse. Verify exact deployed commit and final domain/Auth redirects before broader pilot.
