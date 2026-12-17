# SalesPilot

Multi-business CRM and sales workspace using Next.js, Supabase Auth/Postgres and Vercel.

Features: email/password authentication; workspace memberships and row-level security; HOT/WARM/COLD leads with New, Contacted, Quoted, Negotiation, Won and Lost stages; contact editing; follow-up creation and completion; basic quotation and product catalogue records; dashboard charts, pipeline, activities, top companies and lead sources; public read-only guest demo with fictional data.

Copy .env.example to .env.local, configure the Supabase URL and publishable key, then run npm install and npm run dev.

Never put a Supabase secret/service-role key in browser code or commit environment files. The original Google Sheet and Make automations remain untouched until data migration is tested.
