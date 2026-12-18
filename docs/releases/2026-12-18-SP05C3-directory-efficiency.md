# SP-05C.3 — targeted directory summaries and deferred contact details (2026-12-18)
Base main 2dcb213755dc864f90e16477387bfd9204ed4284 (PR #29). R0 incremental. Fictional pilot only; no schema, RLS, grant, credential or provider changes.

## Evidence-driven decision
The first candidate fetched all 1,000 names at startup and deferred full contact details. Although cold REST JSON fell 46.6%, opening Customers subsequently duplicated much of that transfer. This candidate was rejected. The refined candidate requests an exact count via HEAD, then reads only the names referenced by loaded tasks, events and open requests; an idle workspace makes no names GET. A bounded ID query handles up to 100 unique references (one query, not one per customer). Above 100, use the former 1,000-label cap rather than generate a large URL or unbounded fan-out. If the count header is not exposed, fall back to the former loaded count and name-only projection. Revalidate membership after the names read; fail closed on failed checks.

| Identical fixture journey | Base | Refined candidate |
|---|---:|---:|
| Cold initial REST JSON bodies | 120,203 B | 1,388 B |
| Cold customer GET body | 119,001 B | 64 B |
| Cold REST reads | 11 | 13 |
| Cumulative after one permission review + opening Customers | 120,259 B | 120,749 B |
| Cumulative REST reads | 12 | 18 |

Both widths (320 and 1440 CSS px) produced the same measurements with 1,000 fictional customers, 1,000 fictional sellers, one open request and one task referencing the same customer. Cold REST bodies shrink 98.8%; the matched journey costs 490 additional body bytes (+0.4%) and six extra reads. This is a privacy/data-minimization and cold-payload trade-off, **not** a reduction in every journey, overall mobile bytes, actual database CPU, request charges, or measured latency. HTTP headers, TLS, images and JS are not included. For dense workspaces the bounded fallback retains the earlier name-list cost. No new persistent CRM cache or background polling.

## Behaviour and security
- Customer browsing, existing substring name/phone search, masked contact labels, duplicate detection and pickers still load the former full directory (up to 1,000) when required. Until a membership-checked directory is loaded, customer-dependent forms and list actions are not exposed; submissions also require loaded directory state and a selected customer from it.
- Full detail refreshes remain on customer workflows. Name summaries contain no phone/email. For permission review only the selected channel destination of the exact lead is fetched, scoped to the workspace, with membership and final queue readiness/price/channel/lead checks. Contact value remains transient and clears on navigation/refresh/visibility change/timeout; no automatic outreach. Existing server rules and suppression remain authoritative.
- History receives a separate bounded name lookup with membership revalidation; no closed permission is treated as authorization to contact. Reconfirm still opens the original new-permission form.
- The pre-existing 1,000-row full-directory cap remains; this is not server-side customer pagination/search or authoritative duplicate enforcement above the cap. Further work requires a tested server contract/isolated database rehearsal and scope-safe query/consent parity. Count and query latency under real workloads are unmeasured. Full workspace mutation refresh is retained for correctness.

## Verification
- Candidate verify: 59 unit tests, 108 preview checks, base stylesheet lock, typecheck; production Next build with local fictional-backend settings.
- Baseline and candidate real Chromium fixture at 320/1440: same matched journey, cold reads/bytes, last customer by phone, exact task preselection, duplicate after refresh. Candidate tests also verify exact fresh destination, denial on changed price, membership change and failed detail read hide customer controls, closed history names and reconfirm preselection, idle no names GET and bounded fallback for over 100 references. The initial new test failed against the old build; the refined targeted test also failed against the rejected broad summary candidate. Missing mocked CORS count header corrected to match exposed PostgREST response; code preserves previous fallback for intermediaries that omit it.
- Inherited SP-05C.2, approved shell 320/390/1440, package-import and rehearsal install/quotes/Data Saver/offline browser regressions passed. Updated older mock API projections/count headers to match the actual GET/HEAD contract without weakening their functional checks. The final SP-05C.3 test also explicitly omits the HEAD count header and verifies the name-only fallback. In the inherited 1,000-customer/1,000-seller fixture with no referenced customers the cold REST bodies are 714 B and 11 reads (still no actual transfer/billing claim). No hosted sign-in or real contact records used. Revert commit/PR or prior deployment for app-only rollback; no data migration to reverse.

## Release gates
No commercial operations, real outreach, paid Academy, AI recording or recruiting. Outstanding strict hosted session revocation, disaster recovery and restore, privileged RPC review, live authenticated/cross-tenant acceptance, final legal terms/operator/employer authorization, domain/Auth and provider-plan suitability stay open. SP-05C remains partially complete.
