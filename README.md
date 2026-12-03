# МАЛЧИН — modular monolith

The application is a **modular monolith**: one Cloudflare Worker deployment, one D1 database, and Catalog, Sellers, Saved and Orders modules with explicit public interfaces. See [architecture and module boundaries](docs/ARCHITECTURE.md).

The approved landing page is preserved. Five additional full pages run on **Malchin JS**, a small, dependency-free browser framework in `src/framework/`. React, JSX, TypeScript and Tailwind are not required by the active app. Vite is only a development/build tool. See [pages, design boundaries and run/apply instructions](docs/PAGES.md).

```sh
npm ci
npm run db:migrate:local
npm run build
npm run dev:api
# In a second terminal for hot reload:
npm run dev
npm test
npm run build
npm run preview
```

Open the URL printed by Vite. Browser verification: start the server, then `npm run test:browser`. It uses installed Microsoft Edge on Windows; elsewhere set `BROWSER_EXECUTABLE` or install Playwright Chromium with `npx playwright install chromium`. `BASE_URL` overrides the default `http://127.0.0.1:5175` (or set it to the Vite URL printed in your terminal).

## Structure

| Location | Responsibility |
| --- | --- |
| `index.html` | Static semantic homepage: content paints without waiting for JavaScript |
| `src/tokens/` | Primitives → brand → semantic/context → component token contracts |
| `src/framework/` | DOM collection helper, signals, effects, hooks and hash router |
| `src/components/` | Autonomous reusable custom elements |
| `src/modules/catalog/` | Product queries, catalog/detail views and product database access |
| `src/modules/sellers/` | Public seller data, visibility policy, registration and browser-local seller profile |
| `src/modules/saved/` | Saved IDs, commands and saved view |
| `src/modules/orders/` | Local draft state, commands and order view |
| `src/shared/` | Shared UI, formatting, matching, storage and HTTP mechanics |
| `src/pages.css` | Scoped styles for new pages; approved landing CSS stays unchanged |
| `worker/index.js` | Server composition root; dispatches to public module APIs |
| `migrations/` | Versioned schema and initial sample data |
| `src/main.js` | Browser composition root, routes and approved-home wiring |
| `components.html` | Developer-only component and theme demonstration |
| `tests/` | Framework lifecycle and actual browser interaction checks |
| `legacy-react/` | Previous React entry points retained for reference/rollback |

Read [the framework guide](docs/FRAMEWORK.md), [component contracts](docs/COMPONENTS.md), [tokens](docs/TOKENS.md) and [performance notes](docs/PERFORMANCE.md).

## Routes

`#/` · `#/products` · `#/products?category=cow&q=мах` · `#/saved` · `#/products/1` · `#/orders` · `#/sell` · `#/malchin-info` · `#/malchin-change` · `#/information-page` · `#/how-it-works`.

Catalog, product, saved, order and seller routes render separate pages with shared navigation and footer. Browser Back/Forward and direct links work. Unknown routes show a recoverable message. Hash routing needs no rewrite rules on a static host. The Worker serves `dist/` plus the D1 API; use `npm run deploy` to apply migrations and deploy both.

## What “real project” means at this stage

Products and sample public seller profiles are persisted in Cloudflare D1 and read through the Worker. See [D1 setup, SQL editing and deployment](docs/D1.md). **The four listings remain sample data. Seller registration and ordering are still demonstrations**: a registered profile is saved only in this browser, with no account, server-side personal-data writes or payments. Favorites persist only as product IDs in this browser. An actual marketplace launch still needs an authenticated backend, validated listings/prices, authorization, order/payment processing and privacy/operational work. The separate Next.js/Supabase repository has not been changed.

The landing page uses the unchanged approved `preview*.css` files. The current approved HTML with application rendering disabled is the visual regression reference; the active project is `index.html` served by Vite. New pages use tokens and scoped CSS. The browser suite compares original and active landing styles/geometry plus desktop/mobile screenshots, and verifies the new page flows. Read [verification results](docs/VERIFICATION.md).
