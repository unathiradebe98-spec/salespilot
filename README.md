# Original SalesPilot preview + Quote of the Day notification

Review-only static branch. Do not merge. Based byte-for-byte on the existing `/preview/index.html#home` in `salespilotza.vercel.app`. Existing preview scripts, styles, fonts and image match main commit d441fa3. Only the HTML's stylesheet/script references and two notification assets are added. No customer data, live authentication, or messaging. Use `node --test quote-notice-source/notice.test.mjs` to verify feedback rules. `browser.py` verifies the overlay against the unmodified preview in Chromium.
