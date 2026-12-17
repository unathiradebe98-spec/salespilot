# Risk register

Initial public-safe risk assessment. Risks are open unless evidence proves their controls effective. This is not a legal compliance certification; confirm applicable South African privacy and direct marketing requirements with authoritative sources and qualified review before real use.

| Risk | Priority | Control / acceptance gate |
| --- | --- | --- |
| Cross-workspace customer exposure | Critical | Verify authentication, server-side membership/authorization and relevant Supabase policies with isolated test accounts; reject unauthorized access. |
| Unexpected live data or contact | Critical | Use synthetic fixtures, isolate demo and preview, keep live writes and external sending blocked without scope-specific approval. |
| Public repository leakage | Critical | No secrets, contacts, real names/notes, private screenshots or customer exports; redact logs and use test data. Rotate exposed credentials through authorized process. |
| Consent and uncertain suppression | High | Respect stop contact, review deletion requests, do not contact people without appropriate permission. README notes no organization-wide duplicate/external suppression; resolve or clearly bound before real outreach. |
| Retention and rights handling | High | Owner/employer confirm notice, retention/deletion workflow, rights requests and support ownership before real use. |
| Pricing/date/sale errors or duplicates | High | Test corrections, validity windows, safe retry and independent state; self-reported sales are not verified revenue. |
| Leaderboard privacy or unfair incentives | High | Separate opt-in, handles and aggregates only; avoid employment/payout decisions using self-reports; provide withdrawal. |
| Authentication, provider outages, data loss | High | Test sign-in/recovery/invites/role changes, backup and isolated restore; surface failures and do not accidentally replay mutations. |
| AI hallucination, voice/privacy, automation | High | Not enabled at baseline. Require consent, data minimization, editable human review, approved provider/cost and failure controls before development for real use. |
| Cost overruns, provider quotas | Medium | Meter actual cost, alert before thresholds, evaluate alternatives and require approval for paid upgrades. |
| Slow adoption and inaccessible UI | Medium | Mobile usability, accessibility checks and pilot metrics; improve only proven friction. |

For each change, record the applicable risks, verified mitigations, remaining limitations, responsible role and gate. In incidents, stop unsafe activity, preserve privacy-safe evidence and escalate to authorized owner. Never reapply already-applied migrations or run destructive operations against production for testing.
