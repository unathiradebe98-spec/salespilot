# Connected tools playbook

Use the most appropriate authorized tool for the task, not all plugins indiscriminately. Availability, permissions, cost and token overhead vary; verify project/account before querying or writing. Connected access is not permission to modify production.

| Tool | Use when relevant | Guardrail |
| --- | --- | --- |
| GitHub | Read README, targeted paths, PRs, checks and decision records; documentation/code branch workflow | Verify baseline and diff; no merge/production without approval |
| Graphify | Explore dependencies and relevant paths when a current graph exists | Do not build a costly graph for every small task; verify findings in code |
| Context7 | Obtain relevant version-matched documentation | Prefer official sources; confirm installed versions |
| Supabase | Inspect authorized SalesPilot schema/policies, test isolated fixtures | No customer-record exports or live mutations; migrations and keys require care |
| Vercel / Cloudflare | Inspect applicable project and preview/hosting signals | Correct account, read-only by default; avoid deployments or configuration changes |
| Figma / Product Design | Audit task flows, contrast, layouts, prototype small refinements | Original UI preserved; test accessibility and no private data in designs |
| Canva / Adobe / Logo tools | Approved marketing assets/design exploration | Respect brand authorization, cost, asset rights and honest claims |
| Google Drive | Retrieve authorized SalesPilot knowledge and templates | Do not copy unrelated project data or confidential plans into public GitHub |
| Gmail / Calendar | Prepare approved business communications and schedules | No unapproved sends, invitations, customer outreach or personal data disclosure |

If a tool is unavailable, choose the simplest safe fallback and disclose limits. No paid activation solely to retrieve data. Avoid unnecessary scans; request the minimal needed scope, reuse verified artifacts, and keep results private when necessary.

## Reusable research prompt
Read AGENTS.md, the current README and relevant docs/business files. Identify the business decision, use authorized tools and credible primary sources for targeted research, identify evidence and uncertainties, compare benefit/cost/risk/UX, and recommend the smallest next step. Do not change code, deploy, spend or contact people. Return evidence links, proposed success measures and approval needs.
