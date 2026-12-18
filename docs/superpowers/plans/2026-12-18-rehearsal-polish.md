# Rehearsal polish implementation and acceptance

See ../specs/2026-12-18-rehearsal-polish.md. Stack: Next, React, TypeScript and public manifest with network-only navigation fallback.

- [x] Test missing/valid branding, manifest and worker behavior with fictional responses. Build no customer cache.
- [x] Test repeat/feedback/privacy behavior and original copy; add the unobtrusive Today panel without affecting tasks.
- [x] Test mobile/desktop, manifest resources, install guidance, quote acknowledgement and reload. Publish a draft, not a deploy.

Verified: 38 unit checks, 108 inherited static-preview checks, type and build checks. Chromium at 320px and 1440px had no manifest installability errors. A synthetic install event exercised the install button; physical Windows, Android and iPhone installations not tested. Actual service-worker offline navigation returned only the public reconnect page; browser storage inspection found no private cache entries. Test covers visible red Love confirmation and same-day reload silence. No live or rehearsal environment writes.
