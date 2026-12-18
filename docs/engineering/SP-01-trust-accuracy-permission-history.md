# SP-01 — Trust, reporting accuracy and permission history

Status: bounded application-side implementation, draft for review. Not production acceptance.
Baseline: main `d441fa3f64fbe8a8a7b814e4b358c84d7c872d2d`. Business framework: separate draft PR #14 (not merged). Work authorized for isolated branch only; no merge, production deployment, database mutation, external messaging or paid services.

## Evidence and business outcome
The prior synthetic 30-calendar-day preview rehearsal covered 22 shifts, 110 customer entries, 66 product requests, 44 tasks and 29 task completions. 35 requests expired under the chosen seven-day expiry and promotion schedule; these are test outcomes, not real sales or a forecast. The signed-in mobile implementation and preview are distinct.

| Finding | Bounded change | Acceptance boundary |
| --- | --- | --- |
| CRM period control did not govern lead calculations | Period-aware lead creation-date filtering, SAST calendar boundaries, period-aligned overview, trend, source and company summaries; full Deals and current due tasks retain their operational scope | Based on loaded leads, not all historical records or verified payments |
| CRM labelled estimated won values as revenue | Clearly label estimated won deal value and its creation-date basis | No payments, financial or sales verification feature added |
| External reminders/classifier shown as preserved/ready | State that connection and delivery are not verified in the app | No external provider accessed, triggered or enabled |
| Closed/Reconfirm permissions unavailable in mobile list | On-demand, organization-scoped latest 100 closed permissions; clear History/Blocked filters; no contact or withdrawal action for closed history; only Reconfirm opens a new form requiring fresh explicit permission and server validation | Does not create consent, revive a closed record, or alter database policies; no additional history read during ordinary refresh outside History |
| Shared workspace may be stale | Explicit reminder to refresh and review current permission and offer before manual contact | No automatic polling or external push added |

## Verification
- Existing preview regression: `node tests/preview.cjs` — 108 checks passed.
- Extracted baseline report/open-only presentation behavior for new regression tests: 4 expected failures (unfiltered data, incorrect estimated total, absent closed-state action guard, absent history separation). The baseline extraction was a test scaffold, not a change to prior application code.
- `node --import tsx --test tests/sp01.test.ts` — 4 passed, covering period boundaries, reporting values/trends, closed permissions, and separated lists. The application consumes these helpers. UI browser and actual Supabase queries are not established by these tests.
- `node --import tsx --test src/features/salespilot-2/utils/*.test.ts` — 25 passed.
- `npm run typecheck` — passed; `NEXT_TELEMETRY_DISABLED=1 npm run build` — passed. Build warned about Supabase Realtime `process.versions` and Supabase `process.version` in Edge Runtime and Webpack large-string cache serialization; npm warned on its environment http-proxy config and esbuild install script policy. No changes to these dependencies or settings. Typecheck repeated after changing new test extension to TS for the established tsx runner.
- No runtime auth, mobile visual, external delivery or rollback SQL acceptance performed. No database migration included.

## Remaining risks and next gate
Before real outreach/customer-data use: isolated PostgreSQL/Supabase parity rehearsal for complaint resolution requiring explicit new review, organization-wide duplicate detection and suppression, organization/ownership/role isolation, reliable consent, rights handling, and concurrency/recovery. Existing README describes duplicate/external suppression limitation. Core fetch failures, full pagination beyond current list caps, current/stale permission visibility, lost-response recovery, overdue/task prioritization, and pilot UX/browser acceptance remain separate investigation items. Do not label partial results as verified revenue or production readiness. Owner approval required for any deployment or new expense.

R0 incremental financial spend; only local dependency installation/tests and GitHub draft evidence. The project owner retains final authority. No customer details or private company materials in this public repository.
