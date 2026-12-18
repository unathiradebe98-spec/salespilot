# Preserve the approved SalesPilot rehearsal layout

Visual authority: /preview/index.html#home from hosted original production build d441fa3. Its desktop sidebar, mobile bottom navigation, Home columns, brand, typography, icons and base stylesheet are the reference.

Use previously reviewed SP-03 preview assets (c7d3157) at /preview/ on this isolated branch, including the original daily quote notice, optional folded setup and better customer/follow-up flows, search and pagination. The original stylesheet and icons are byte-identical to production, and the HTML has the existing Narwhal favicon. This is a visual workflow walkthrough with fictional changes in browser memory only. It does not sign in or mutate a database. The live alias and functioning rehearsal are unchanged.

The separate signed-in dashboard still uses a different layout. To bring the working app into the approved design, reuse the reviewed shell and Home, then bind honest scoped records and actions for Customers, Products, Wishlist and Follow-ups. Before replacing the entry point, verify navigation, desktop and phone layout, durable save/reload, permissions and duplicates, remove demo totals, and keep production and notification switches intact.
