# SP-01: Trust and accuracy (static SalesPilot preview)

Base: `9c5d6d5117b05f76586f3f1c6699bfc2a32e2093` (prior audit fixes). This review branch must not be merged to production. No live account, database, outbound messages or payments.

- Sales history counts the workspace's actual session-only sample entries, with corresponding status filters and no claimed revenue. Returned/disputed entries are not counted as active. Leaderboard scores are illustrative fixtures, labeled as such, with independent period fixtures.
- One-time permission history records confirmation, changed contact, service pause/review, retry, completion, purchases, withdrawal and renewal where applicable. Dates use South African time, full contact details stay out of the history, and an old permission is not silently replaced. Before creating a request, confirm the customer, contact, product, opt-out and pending draft still match the intended action.
- Ready means the salesperson may act on the saved permission; the preview has made no contact. Contact recorded is a recorded action, not a delivery receipt. Record-wide stop permission applies to that customer record, not unverified duplicates.
- Verified with four targeted isolated script checks, inherited preview tests, focused browser cases, and previous audit-fix retests. Production acceptance remains a separate gate.

Next gates: SP-02 daily flow for one salesperson, followed by SP-03 low-cost load and performance checks. SP-04 requires friend/owner approval and a verified signed-in workspace with isolation, persistence, permission and recovery checks before real data. SP-05 remains deferred.
