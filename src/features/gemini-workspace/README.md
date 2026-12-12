# Gemini workspace integration

This folder ports the enhanced workspace from the separate Salespilot-2 project:
- Full CRM workspace and navigation
- Lead pipeline, contacts, deals, quotes and products
- Charts, reports, command palette and quick actions
- Smart input helpers, CSV utilities and demo seed data
- Motion components and reusable UI elements

## Safe integration boundary

The updated workspace is mounted at `/demo` with fictional sample data. Its source
version uses browser-local persistence and is not connected to the production Supabase
tables. The existing authenticated `/dashboard` route and Supabase account/data access
are intentionally left unchanged until each new screen and action is mapped to the
existing database schema and tested with row-level security.

The copied `AuthScreen` and `App.tsx` are retained as source/reference files. They are
not used to replace the production Supabase sign-in flow.

The Gemini CSS is scoped to `#salespilot-gemini-demo` and Tailwind Preflight is omitted
to avoid changing styles on the existing app pages.
