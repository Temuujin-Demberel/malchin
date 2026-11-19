# МАЛЧИН — custom JavaScript application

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

Open the URL printed by Vite. Browser verification: start the server, then `npm run test:browser`. It uses installed Microsoft Edge on Windows; elsewhere set `BROWSER_EXECUTABLE` or install Playwright Chromium with `npx playwright install chromium`. `BASE_URL` overrides the default `http://127.0.0.1:5173`.

## Structure

| Location | Responsibility |
| --- | --- |
| `index.html` | Static semantic homepage: content paints without waiting for JavaScript |
| `src/tokens/` | Primitives → brand → semantic/context → component token contracts |
| `src/framework/` | DOM collection helper, signals, effects, hooks and hash router |
| `src/components/` | Autonomous reusable custom elements |
| `src/app/catalog.js` | D1 API client and instant search helpers |
| `src/app/pages.js` | Catalog, details, saved items, orders and hook-driven seller form |
| `src/pages.css` | Scoped styles for new pages; approved landing CSS stays unchanged |
| `worker/index.js` | Public read-only products/sellers API backed by D1 |
| `migrations/` | Versioned schema and initial sample data |
| `src/main.js` | App state, routes and event wiring |
| `components.html` | Developer-only component and theme demonstration |
| `tests/` | Framework lifecycle and actual browser interaction checks |
| `legacy-react/` | Previous React entry points retained for reference/rollback |

Read [the framework guide](docs/FRAMEWORK.md), [component contracts](docs/COMPONENTS.md), [tokens](docs/TOKENS.md) and [performance notes](docs/PERFORMANCE.md).

## Routes

`#/` · `#/products` · `#/products?category=cow&q=мах` · `#/saved` · `#/products/1` · `#/orders` · `#/sell` · `#/how-it-works`.

Catalog, product, saved, order and seller routes render separate pages with shared navigation and footer. Browser Back/Forward and direct links work. Unknown routes show a recoverable message. Hash routing needs no rewrite rules on a static host. The Worker serves `dist/` plus the D1 API; use `npm run deploy` to apply migrations and deploy both.

## What “real project” means at this stage

Products and seller profiles are now persisted in Cloudflare D1 and read through the Worker. See [D1 setup, SQL editing and deployment](docs/D1.md). **The four listings remain sample data. Seller registration and ordering are still explicitly demonstrations**, with no real accounts, customer-data writes or payments. Favorites persist only as product IDs in this browser. An actual marketplace launch still needs an authenticated backend, validated listings/prices, authorization, order/payment processing and privacy/operational work. The separate Next.js/Supabase repository has not been changed.

The landing page uses the unchanged approved `preview*.css` files. `preview.html` is the visual regression reference; the active project is `index.html` served by Vite. New pages use tokens and scoped CSS. The browser suite compares original and active landing styles/geometry plus desktop/mobile screenshots, and verifies the new page flows. Read [verification results](docs/VERIFICATION.md).
