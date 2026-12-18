# First SalesPilot website package import
From Products, an owner or admin can paste their one approved company catalogue URL, preview recognized packages and explicitly select new items to import. Keep manual entry, dashboard layout and customer contact permissions unchanged. Preview does not write. Existing SKUs are not overwritten. Don't infer prices, currencies, stock or promotions; a supported feed can supply verified date ranges and a lower sale price. Unsupported entries are skipped and explained.

Use existing TypeScript runtime, catalogue table and permissions, with no new dependencies or schema. The server is off by default; pilot configuration binds one exact HTTPS source to a workspace. No external writes, notifications, recurring jobs or live rollout. Test with fictional offers first. A subsequent phase may detect changes and show an Apply/Ignore inbox after an authorized store validates the first import.

## Enable in isolated staging
Set the server-only `SALESPILOT_CATALOGUE_PILOT` to a JSON object mapping a single staging workspace UUID to the exact authorized HTTPS catalogue URL. Without the setting, the route is disabled and the control is hidden. No credentials, query parameters, redirects or non-public destinations are supported. Only direct structured ZAR offers with a stable SKU are supported from a page; the importer does not crawl links, run website scripts or guess sale terms. The body is capped at 512 KiB, the network attempt at 6.5 seconds, and the UI at 50 recognized rows per preview.
 
A first-party JSON feed can instead return `{"products":[{"sku":"CUR-1","name":"Linen curtain","currency":"ZAR","price":"899.00","stock":true,"sale":{"price":"749.00","starts":"2026-12-18","ends":"2026-12-20"}}]}`. Stock and sale are optional; undated discounts are not inferred. Review the exact source with its owner before configuring. Use canonical stable SKU casing and keep manual entry for unsupported sites. Do not schedule price monitoring or deploy publicly until a store has approved and validated the source.

## Local verification
- `node --import tsx --test tests/package-import.test.ts src/features/salespilot-2/utils/*.test.ts`
- `node tests/preview.cjs`
- `npm run typecheck`
- Build the browser fixture with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:39037 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=not-a-real-key npm run build`, then run `python tests/package-import-browser.py` with Python Playwright and a Chromium executable. All identities, prices and database responses in the browser harness are synthetic.
