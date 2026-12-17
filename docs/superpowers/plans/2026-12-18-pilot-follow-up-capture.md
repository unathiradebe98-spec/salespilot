# SalesPilot pilot follow-up and capture implementation plan

**Goal:** Help one salesperson find upcoming work and record a visit without searching for the customer twice.
**Scope:** Existing signed-in pilot, same navigation and existing consent/role rules. Use no live database, external sends, deployments or paid services. Do not change the documented contact-suppression gate.
**Approach:** Add two date groups to Today using South Africa's calendar, linking to matching filters in Tasks. Use the exact ID returned after customer capture to offer Log visit and Set follow-up after workspace refresh. If refresh fails, show a refresh-only recovery and keep the new ID for recovery, not another insert. Reuse current styles and forms.
**Alternatives:** A new queue or wizard would duplicate established flows; an automated reminder adds outreach risk without validating adoption first.
**Checks:** Test the SAST midnight boundary, future dates, Today and Tasks wiring, and recovery after an acknowledged successful save. Run existing preview checks, unit tests, typecheck and build using synthetic or no backend. Test mobile at 320 and 390 px if an isolated browser fixture is available.
