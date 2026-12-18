# Website package import implementation plan

**Spec:** ../specs/2026-12-18-package-import.md

- [x] Red/green: parse catalogue schema and feed fixtures; reject unsupported offers without guessing values.
- [x] Bound read-only route: authenticate and verify current manager permissions; accept only exact workspace source, public HTTPS, bounded response and no redirects.
- [x] Add the Products review panel and save only selected new SKUs through existing catalogue RLS.
- [x] Check browser approval flow, route gates, typecheck, build and inherited tests. Document isolated pilot enablement; keep activation and monitoring separate.

Verified: 33 unit tests (8 new), 108 original preview checks, typecheck and Next production build. Chromium at 320px and 1440px using fictional catalogue and mock database verified explicit selection, no preview write, save and reload; actual local API permission gates tested. No actual merchant source approved or tested.
