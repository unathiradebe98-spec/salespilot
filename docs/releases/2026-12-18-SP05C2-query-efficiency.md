# SP-05C.2 — measured workspace query and rendering efficiency (2026-12-18)
Base main: 9aa4fba9c2ce2caefd379288a2d7480576cd9d91 (PR #28). R0 incremental; fictional-data pilot only. No database migration, change in grants, new provider, or commercial/outreach activation.

## Before/after measurements
Production Next builds exercised by real Chromium against an isolated HTTP fixture with 1,000 fictional customers and 1,000 fictional ranked sellers; 320 and 1440 CSS px. Both widths yielded the same initial REST measurement. These are uncompressed JSON body bytes, not transfer/billing or production totals, and exclude JavaScript/media/browser headers.
| Metric | Base | Candidate | Change |
|---|---:|---:|---:|
| Initial ranking rows | 1,000 | 8 | -99.2% |
| Initial ranking JSON body bytes | 50,787 | 411 | -99.2% |
| All initial REST JSON body bytes | 170,091 | 119,715 | -29.6% |
| Initial REST reads (including server membership) | 11 | 11 | unchanged |
| Initial Customer cards | 1,000 | 40 | -96% |
| Next first load JS, pilot route (rounded) | 164 kB (previous build) | 165 kB | +1 kB rounded |

Home needs three ranked sellers; Performance needs eight. The summary retains existing sort order; opening the full rankings performs an independent ranking and workspace-membership read. Explicit refresh in full-rankings form loads full rankings; other refreshes request eight. A changed role/missing membership or ranking read error clears unverified workspace data and controls. The full leaderboard retains the pre-existing provider cap, not a new limit. No shared or persistent private cache. Full workspace mutation refresh and authoritative price/permission checks remain unchanged. The additional deferred ranking and membership requests are made only when opening the full view.

Customer records remain available to search, forms and duplicate checks across the full loaded directory; only rendered cards are batched. Display advances by 40 and resets on search/navigation. The UI discloses the loaded search scope if the exact total exceeds it. Memoized ID lookup avoids repeated linear scans. No changes to base stylesheet, navigation, visible identity fields, consent, suppression or queue projections.

## Verification
- npm run verify: typecheck, 108 inherited preview checks, base stylesheet lock and 59 unit tests (all pass).
- Production build with fictional local backend: pass.
- tests/sp05c2-browser.py (base and candidate): pass at 320 and 1440 px; full rankings including last entry, last customer searchable and preselected in task form, duplicate prevented beyond visible window, exact refresh response sizes, fail-closed role-change and ranking read error; no intended writes in this fixture. The refresh test was corrected to await the actual response rather than inspecting stale already-visible content. Both cases still assert exact response sizes and controls.
- Inherited browser regressions passed: approved shell and core routes at 320/390/1440 px, consent history, customer save/reload, preselected follow-up, Data Saver image bytes and no-store; package importer at 320/1440 px with preview no-write and authorization refusal; rehearsal install/quotes/offline at 320/1440 px with manifest validation and public-only reconnect cache.
- Reference measurements can be repeated with SP05C_BASELINE=1 on the base build and without on candidate. CHROMIUM must point to an available Chromium executable; Python Playwright required.
- Rollback: revert this isolated commit/PR or use previous Vercel deployment; no schema/data rollback needed.

## Remaining work / restrictions
No real customer outreach, commercial operations, paid Academy, AI recording or recruiting enabled. True server-driven customer pagination/search above the current provider cap, count/query-plan evidence at realistic scale, selective refresh, and production performance measurements remain open. Do not reduce loaded customer records or assume a smaller page proves a duplicate check. Strict hosted session revocation, verified disaster recovery, privileged RPC review, final terms/privacy and operator/employer approvals, live cross-tenant/signed-in acceptance, domain/Auth redirects and hosting plan suitability remain release blockers. This is not full SP-05 acceptance.
