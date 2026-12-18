# SP-03: Bounded browser work and honest daily stats

Baseline: SP-02 preview commit 7c43c5f0275fa1174b18f7b5ce23689d13832280. Synthetic isolated static preview only; no production or signed-in data. No new services or dependencies.

## Measured result
Chromium, 390px viewport, fixed South African sample date, 31 repetitions per screen and fixture size; measured in-browser DOM update plus synchronous layout, not internet load time. Workloads: 50, 250 and 1,000 fictional rows per screen. At 1,000 rows, the rendered list is capped at 30 while search still checks the entire in-memory set. P95 render in this rehearsal:
- Customers: 134.6 ms → 4.1 ms.
- Catalogue: 137.6 ms → 8.4 ms.
- Follow-ups: 76.8 ms → 7.4 ms.

Raw preview JavaScript increased by 3,140 bytes for the controls. At 50 customers the observed search p95 changed from 3.9 ms to 5.4 ms; no claim of uniform search gains at small sizes. The catalogue now has a product/variant search; filtered results are paginated and new searches reset to page one. Unchanged background task checks no longer replace the list. Counts on the daily goal come from interactions recorded this tab on the South African date, not a fabricated comparison to yesterday. Search and counts reset appropriately by workspace; existing permission and source data are unchanged. These results do not establish live database costs or slower-phone timing.

## Acceptance
Check 320, 390 and desktop; search through the far end of 1,000 rows, page forward/back, clear a query, and log one fictional interaction. Rerun dated task rollover, consent, invitation role, focus, quick customer capture, history and inherited workflow checks.

## Gate after preview
Approve a separate signed-in staging test with fictional data before inviting a real seller or using actual customer records. Account and workspace isolation, saved records across reload and sign-out/sign-in, retry and recovery, email/invite behavior, withdrawal across duplicate customer records, and authorized notification delivery are not proved by static preview. Do not change production, contact an employer, or enable sending, payments or paid features as part of SP-03.
