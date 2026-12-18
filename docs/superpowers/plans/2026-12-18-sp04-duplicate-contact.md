# SP-04 stop-contact protection for duplicate records

**Goal:** A newly recorded stop-contact event removes matching phone or email destinations from the one-time request workflow in the same workspace. It must not grant consent or merge people.

- Write rollback-only fictional acceptance for already-open and new duplicate requests, matched phone/WhatsApp, matched email, later customer edits, unrelated channels, and normal separate workspaces.
- Keep an access-restricted destination fingerprint at the time Stop contact is recorded. Only match unambiguous normalized phone/email values within a workspace. Preserve existing per-record stop and deletion handling. Do not backfill historical destinations from current contact fields.
- Enforce on the request queue and new inserts; follow the existing readiness checks for contact handoff, retry and contact logging. No automatic outreach and no original layout change.
- Run the new and inherited SQL tests in R0 staging only; save a draft. Document historical reconciliation, scope and privacy constraints before a real customer pilot.

## Walkthrough for Unathi (not scheduled)

Use only fictional records in an isolated app; do not enter customer or employer information. Set aside 20 minutes. Start without coaching: ask Unathi to save a fictional curtains shopper, add a next-day reminder, and explain whether the app sent anything. Next, show him the same fictional shopper entered twice and have him record Stop contact on one entry. Ask him what he expects to see on the other and whether he knows what to do next. Record minutes, dead ends, and his exact feedback. Don't treat this fictional session as evidence of sales impact.

Before live use, review any historic opt-outs with the owner (current fields may no longer match their original destinations) and agree retention and re-consent handling. Exact matching does not identify a person or normalize extensions/ambiguous formats. Confirm approval from Unathi before inviting him and separate authorization before customer data, outreach, or production deployment.
