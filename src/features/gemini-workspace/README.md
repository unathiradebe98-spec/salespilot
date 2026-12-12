# Gemini workspace integration

This folder ports the enhanced workspace from the separate Salespilot-2 project:
- Full CRM workspace and navigation
- Lead pipeline, contacts, deals, quotes and products
- Charts, reports, command palette and quick actions
- Smart input helpers, CSV import/export and motion components
- Responsive views, keyboard interactions, modals and contact drawer

## Main dashboard integration

The authenticated `/dashboard` route now uses the Gemini workspace UI while retaining
SalesPilot's existing Supabase authentication and organization membership checks.

The authenticated workspace loads records scoped to the current organization and
persists lead, follow-up, activity, quotation status, quotation creation, and product
changes to the existing Supabase tables. Quote line items are serialized in the
existing quotation notes field so they can be reconstructed on reload.

## Remaining integration boundaries

- Email actions currently log an email activity; they do not send email directly.
- Automation toggles are preferences only; they do not run background jobs.
- Workspace name and monthly target are session-level until a persistent settings
  table is confirmed.
- The current database connection was unavailable during this integration pass, so
  Supabase writes, RLS behavior and the full authenticated flow still require a live
  database test before production release.
- The copied `AuthScreen` and `App.tsx` are retained as source/reference files and
  are not used to replace the production Supabase sign-in flow.

The Gemini CSS is scoped to `#salespilot-gemini-demo` and Tailwind Preflight is omitted
to avoid changing styles on the existing app pages.
