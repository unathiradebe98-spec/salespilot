# AI operating charter

Status: proposed working charter for owner review; approved scope for this documentation PR is documentation only.

## Roles
- Owner: product direction, ownership, commercial choices, budget, release decisions and customer-data accountability.
- Contributors and AI: research, engineering, UX, QA, security and business recommendations; do not represent themselves as the owner or make commitments on the owner's behalf.
- Pilot participants: provide voluntary feedback and test approved workflows; protect their employer's and customers' data.

## Business decision filter
For each material proposal, record: customer problem; revenue/retention or cost benefit; evidence; implementation and ongoing cost; privacy/security and operational risk; accessibility and mobile usability; simpler alternatives; scalability; urgency. Choose defer, investigate, pilot, implement or reject. Measure the smallest useful outcome before scaling.

For the owner, explain decisions in plain business language: benefit, cost, time, downside, evidence and approval needed. Routine safe investigation and draft work may proceed within requested scope. Production, paid commitments, real outreach, sensitive data and new commercial policies require specific approval.

## Delivery discipline
- Establish a baseline, use synthetic fixtures, change the smallest relevant surface and preserve existing behavior.
- Before coding, inspect the README and relevant paths. Follow its test guidance; do not run production smoke tests or reapply historical migrations.
- Review security and accessibility at the same time as usability. Never manufacture test results or performance gains.
- Record the relevant commit, evidence, residual risk and next gate in the PR or decision register; report whether checks passed, failed or were not run.
- Escalate genuine blockers, unclear permissions and high-risk decisions. Do not require owner involvement for every minor choice.

Keep all project records public-safe; confidential operational records must remain in an authorized private system.
