# SalesPilot by Narwhal — changes

## SP-05C.4A — staging-only database contract (review candidate)
- Adds bounded masked customer pages and a membership-checked transaction-scoped Pilot creation operation; preserves existing lead RLS and legacy duplicate/stop behavior.
- Real isolated staging SQL passed for 1,507 fictional customers; no live migration or app integration; native concurrency/rollback review and frontend acceptance required.

## SP-05C.3 — targeted name summaries and deferred contacts (2026-12-18)
- Count customers without downloading contact details on Home; fetch only referenced names in a bounded query, retain safe loaded-count and high-reference fallbacks.
- Load full existing directory for customer workflows with membership revalidation. Review only the exact latest channel destination and recheck readiness/price; never persist contact data in cache.
- Fictional 1,000-customer fixture: 98.8% less initial REST-body data; matching review + customer-list journey +0.4% body data and six more reads. No server pagination or full SP-05 acceptance claimed.

## SP-05C.2 — measured workspace efficiency (2026-12-18)
- Fetch eight ranking rows for workspace summaries and load full rankings on demand with membership revalidation.
- Render customer cards in batches of 40 without narrowing loaded search, duplicate or picker data; memoize customer and product lookup.
- Isolated 1,000-customer/1,000-seller Chromium fixtures: 29.6% less initial REST JSON body data; no reduction in initial read count. Existing release blockers remain.

## SP-05 — R0 pilot efficiency candidate (2026-12-18)
- Adds local verification command, release rules, read-only resource audit, and pilot release checklist.
- Compressed Academy preview photo with a device-local Data Saver option; versioned public-media caching only.
- Narrower pilot request and event projections; preserved all read limits, authorization checks, refresh behavior and price/permission validation.
- Interim fictional-data pilot terms and draft privacy notice, linked on the auth screen and profile. Final legal review pending.
- Explicit private no-store headers on authenticated flows. Commercial/outreach features remain off. No schema mutation in this candidate.

## Previous accepted pilot
- PR #27: original approved layout integrated into main; importer, installation, quotes and privacy safeguards; separate sample Academy and Talent.
