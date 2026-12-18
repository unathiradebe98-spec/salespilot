# SalesPilot onboarding preview

Review-only static fixture; do not merge this hosting branch. The original app scripts and visual styles are unchanged. Only the preview entry loads the extra onboarding script. Quote of the Day is preserved.

The three signup paths are personal, company, and a fictional team invite. Nothing signs in, calls a backend, creates an account, sends an email, or stores submitted email/password. The confirmation and resend screens are simulations. The checklist updates only after a customer or follow-up is saved in the sample app, can be hidden on Home, and remains available in Settings. Privacy choices default off.

Before adopting this in the signed-in application, verify default private workspace setup against the real account creation trigger in a non-production project; test email confirmation, invalid and expired links, resend rate limits, returning-user sign-in and existing invitation email/role validation; keep actual workspace roles authoritative and do not restore invite roles from URL data. Test with fictional accounts only.
