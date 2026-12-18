# SP-02: Daily salesperson flow (static preview)
Base: SP-01 trust preview commit 96ea9f8c802c209d53075f6ceba2c34908700d2b.

- The existing Add Customer form supports both Save customer and Save and set follow-up. The latter saves the customer first, opens a follow-up with that customer already selected, and does not create a follow-up unless the second form is saved. Cancelling keeps the customer. This is an internal reminder, not marketing permission.
- The customer detail puts Set follow-up with its other main actions. The Customer history keeps events newest first and adds filters for Interactions, Product requests, and Follow-ups. New entries use SAST; legacy fixtures are explicitly undated. Contact values are not copied into history text.
- No shortcuts bypass the existing prerequisite flow, form validation or explicit product-request consent. No actual customer data, emails, payments or production integration.
- Next: SP-03 measure search/render and update costs; no production or real-user pilot until separate approval plus verified signed-in readiness.

Run flow.py with Playwright and Chromium (default /tmp/chromium), set SALES_DAILY_URL to a URL or use the default local preview path. Existing preview checks, SP-01 trust tests and the prior audit-fix browser checks were also exercised against this preview.
