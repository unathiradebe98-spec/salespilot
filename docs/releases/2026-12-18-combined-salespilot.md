# SalesPilot repository integration (not a release)

Combine the website package importer (#22) with the signed-in rehearsal polish (#23, built on #21). Resolve the shared Products/Today dashboard files without redesigning the original layout. Keep all existing features and both draft histories. No LocalEats, Cloudflare, domain, billing, or live data changes.

The source now explicitly disables Vercel Git auto-deployment from SalesPilot main and the named review branches. Main is code only until separately released. Do not restore automatic deployment until the eligible Vercel plan is confirmed, staged acceptance is complete, and the owner has approved the live deployment and database change. Test against a separate deployment first; no production env copying.

For any later live release: apply the reviewed duplicate-contact safety migration only with separate authorization and verified fallback/recovery; existing workspace permissions and notifications remain unchanged. Leave SALESPILOT_CATALOGUE_PILOT unset until a merchant approves an exact source and its acceptance checks pass. No import monitoring, WhatsApp/email automation, or real rehearsal data is activated by this integration.
