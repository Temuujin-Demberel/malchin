# Verification — 18 November 2026

Selected project: `D:\repos\malchin-website-source\malchin-figma-code`.

- `npm test`: all 6 framework/router/search tests pass.
- `npm run build`: Vite production build passes, 27 modules.
- `npm run test:browser`: all 9 interaction groups pass in headless Microsoft Edge.
- Approved landing page: exact computed styles and element geometry match `preview.html` at 1440px and 390px; full-page screenshots match within a small GPU image-rasterization tolerance. Original reference CSS/artwork are unchanged.
- New pages: Products, Product details, Saved, Orders and Seller registration fit 320, 390, 768, 1024 and 1440px without horizontal overflow (25 route/width combinations).
- Search: live matching, keyboard autocomplete, Escape, IME composition, clear/reset, combined filters, sorting and query reload pass. Final local typing-to-result sample: approximately 4.3ms, against a 200ms smoke budget. This is not field INP.
- State: saved items persist; keyed card identity survives favorite changes; local order drafts persist and delete correctly; seller validation succeeds without storing personal data.
- Navigation: separate pages, deep links, browser Back, missing routes/products, mobile menu and success-message focus pass.
- Component lab: observed attributes/properties, CustomEvents, Shadow DOM isolation, custom-property theming, outside Light DOM CSS, hooks and signals pass.
- No browser runtime errors or failed HTTP responses in the suite.
- `node tests/production.js`: all six built routes load and visible images decode successfully, without runtime errors or failed responses.

Reports/screenshots are generated under ignored `test-results/`. The approved landing has not been redesigned. New product-detail image sizing was corrected after reviewing mobile screenshots.

Limitations: four sample listings; orders are local drafts, registration is a form demonstration. No authenticated accounts, Supabase writes or real transactions are added in this prototype. The separate Next.js/Supabase project is unchanged. Production Core Web Vitals still require representative device/network or field measurement.

## D1 integration — 19 November 2026

- Remote database `malchin-catalog` is migrated and bound to the production Worker. Four sample products and four public sample seller profiles were preserved.
- `npm test`: all 10 tests pass, including actual SQLite migration/constraint/visibility queries and client atomic pagination/error handling.
- Production build passes. Repeated remote migration reports no migrations to apply, preserving existing records.
- Local D1 browser testing changed and restored a product price and seller name; changes reached the API, product details and homepage without rebuilding.
- Live D1 browser checks pass for paginated reads, seller data, invalid inputs, rejected public writes, API error/retry and an empty database. Production records were not changed by browser tests.
- Live interaction suite passes all nine groups over validated TLS 1.3: search/autocomplete, filters/sort, saved items, local draft orders, seller form, navigation, responsive layouts and component lab. All five additional pages fit widths 320, 390, 768, 1024 and 1440px. No runtime errors. Typing-to-result sample was 5.7ms (not field INP).
- Local visual/interaction suite passes all nine groups. The current user-approved `index.html` without application rendering is the visual baseline. This preserves the user's `f2e93ea` removal of the hero benefits section instead of comparing against the older `preview.html`.
- Landing CSS and artwork were not modified. Database content replaces matching card fields, with no hardcoded catalog fallback on failure.

Latest production Worker version: `852359a1-1c39-4b0d-b92e-2d217bf73e5a`. The API is read-only for visitors; orders remain local drafts and registration remains a demonstration. Catalog administration currently uses authenticated Cloudflare D1 Console/CLI; there is no seller/admin write UI yet.
