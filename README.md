# SalesPilot by Narwhal

Extract the archive, then open the top-level index.html directly. Keep public/preview alongside it in its original location. The [preview guide](public/preview/README.md) lists sample journeys and limitations.

The standalone interface is in public/preview. It also opens at /preview/index.html on a Next.js host. The root page redirects there when Supabase configuration is absent. Configured projects retain their original sign-in, middleware and authenticated dashboard. The preview operates independently of that dashboard. Sample data stays isolated.

For GitHub, upload the extracted contents to a new branch of your project or a new private repository. Keep package.json at the root. The original project's setup notes are in [ORIGINAL-README.md](ORIGINAL-README.md). The standalone UI needs no credentials. Avoid uploading secrets or real customer records.

Run `node tests/preview.cjs` to check the preview logic with a simulated DOM.
