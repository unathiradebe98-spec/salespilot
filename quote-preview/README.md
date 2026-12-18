# Quote of the Day · static SalesPilot review branch

Do not merge this hosting tree or point production at this branch. The only hosted file is the compiled `index.html`. There is no live sign-in, database, push notification, or real customer data. Favorites and preferences are local. “Try tomorrow” advances the quote date only, for reviewing the experience. All 40 quotes are original pilot copy.

The component is mounted in a copied Today branch of the known SalesPilot sample workspace. To reproduce, check out app code commit `136fb08d8e49ace0cf83405b87eea625dd60743e` separately, copy this `quote-preview` directory to `.quote-check` and install the locked dependencies. Run the following from that app checkout:

```sh
node --test .quote-check/verify/quote.test.mjs
python3 .quote-check/prepare-fixture.py
mkdir -p /tmp/salespilot-quote
node_modules/.bin/esbuild .quote-check/mount.tsx --bundle --minify --legal-comments=inline --alias:@/lib/supabase/client=./.quote-check/db.ts --jsx=automatic --outdir=/tmp/salespilot-quote --define:process.env.NODE_ENV='"production"'
python3 .quote-check/package-preview.py
```

The isolated Chromium script expects Playwright for Python, a browser at `/tmp/chromium`, and the static artifact above; set `QUOTE_URL` to run it against a preview URL. The decision to integrate with the signed-in app is separate from this artifact.
