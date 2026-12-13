# SalesPilot-2 workspace integration

This folder contains the interactive workspace feature set imported from the `Salespilot-2` repository.

- The existing Next.js/Supabase sign-in and authenticated dashboard remain separate.
- The full interactive sample workspace is exposed at `/demo`.
- The preview uses fictional seed data and browser-local storage under the demo profile. It does not read or write Supabase customer records.
- Styling is scoped to the workspace root. Tailwind theme and utilities are loaded without a global preflight reset so existing main-app styling remains intact.
- Utility tests can be run with `npm run test:salespilot-2`.

Original source: https://github.com/unathiradebe98-spec/Salespilot-2
