# МАЛЧИН modular monolith

МАЛЧИН is one application, built and deployed as one Cloudflare Worker with its static frontend assets. Its business features are organized into modules with public JavaScript interfaces and private implementations. One D1 database serves the backend. Browser and server execution are separate technical layers of this application, not independently deployed services.

```mermaid
flowchart TB
  browser[Browser] --> assets
  browser --> http
  subgraph deployment[One Cloudflare Worker deployment]
    assets[Built HTML / CSS / Malchin JS frontend]
    http[Worker composition root]
    http --> catalog[Catalog server module]
    http --> sellers[Sellers server module]
    catalog --> projection[Sellers public read contract]
    sellers --> projection
    catalog --> db[(One D1 database)]
    projection --> db
  end
```

## Module ownership

| Module | Owns | Public contracts | Storage |
| --- | --- | --- | --- |
| Catalog | Products, categories, loading/retry, filtering, catalog/detail views | `getProducts`, `findProduct`, `loadCatalog`, `createCatalogResource`, page renderers, `catalogAPI` | D1 `products` |
| Sellers | Public seller projection/visibility, registration and browser-local profile | `registrationPage`, `createSellerProfileStore`, `sellerInfoPage`, `sellerChangePage`, `sellersAPI`, `publicSellerReadModel` | D1 `sellers` (public samples); browser `malchin:seller-profile` |
| Saved | Saved product IDs and saved-list view | `createSavedStore`, `savedPage` | Browser `malchin:favorites` |
| Orders | Draft validation, creation/removal and order view | `createOrdersStore`, `ordersPage` | Browser `malchin:drafts` |

Saved and Orders are browser-only modules today. There are deliberately no fake order/account backend services. Seller registration is a demonstration that stores the entered profile only in the browser; it does not create an account or public seller record. Real accounts, authorized seller editing, payments and submitted orders need separate implementation.

## Layout

```text
src/
  main.js                       # Browser composition root and approved-home wiring
  app/                          # Component lab and optional dialog composition
  modules/
    catalog/
      client/index.js           # Public browser API
      client/data.js            # Private API adapter/read state
      client/resource.js        # Request lifecycle
      client/pages.js           # Catalog and detail views
      server/index.js           # Public backend API
      server/repository.js      # Product SQL
    sellers/
      client/index.js           # Registration/demo view exports
      server/index.js           # Seller HTTP API and published read contract
      server/repository.js      # Seller SQL and visibility policy
    saved/client/               # Public API and private saved-state commands
    orders/client/              # Public API, draft commands and page
  shared/                       # Formatting, generic matching, storage and HTTP mechanics
  components/                   # Reusable presentation-only Web Components
  framework/                    # Malchin JS DOM helpers, signals, hooks and router
  tokens/                       # Primitive, brand, semantic and component tokens
worker/index.js                 # Server composition root
migrations/                    # One ordered migration history for the shared database
```

## Boundary rules

1. Other modules and composition roots import only a module's `client/index.js` or `server/index.js`. Repository files, stores and renderers are private implementation details.
2. Client code cannot import server code. Server code cannot import browser code. Public entries are split by runtime so the frontend cannot accidentally bundle database access.
3. Shared utilities, framework and generic components do not import application modules. Module dependencies must remain acyclic. Modules cannot import composition roots.
4. Catalog owns SQL on `products`; Sellers owns SQL on `sellers`. A shared database does not grant unrestricted cross-module table access.
5. Catalog consumes Sellers' explicit `publicSellerReadModel`: a fixed SQL projection of public fields and public rows. This permits one efficient paginated query while keeping the seller table schema and visibility predicate inside Sellers. It is a read contract, not permission to write another module's table. User input is always bound separately.
6. Backend collaboration is in-process through JavaScript imports. No internal HTTP calls, separate Workers, message broker or distributed transactions are required.
7. Modules own business state and commands. The browser root composes their public commands, routes and layout. Catalog getters return snapshots of frozen product records; persisted UI state is read through snapshots.

Current module dependencies: Saved → Catalog, Orders → Catalog, Catalog → Sellers (server public projection). The seller form receives category choices from the composition root rather than importing Catalog. The whole business-module graph is acyclic, including dependencies across both runtime layers.

`npm run check:architecture` enforces public-entry imports, runtime/layer boundaries, acyclic module dependencies and table ownership. `npm run build` runs that check before Vite, so the existing Cloudflare build command enforces the rules too. These are source-level guardrails, not a security sandbox; changes to the shared read contract still require review.

## Request example

1. Catalog's browser resource calls `GET /api/products`.
2. The single Worker dispatches to Catalog's public server API.
3. Shared HTTP mechanics validate pagination; Catalog's repository selects published products joined to Sellers' published public projection.
4. D1 returns data to the browser. Catalog publishes a complete snapshot, then the shell renders the page through module contracts.
5. Search and autocomplete operate on the loaded snapshot locally. A favorite action calls Saved's command; an order-draft action calls Orders' command.

URLs, API response shapes, database schema, local-storage keys and the approved landing markup/CSS remain compatible with the previous version. This refactor does not require a new database migration.

## Development and release

Use the same [D1 development setup](D1.md): build assets, run the local Worker on port 8787, and run Vite for hot reload. Vite proxies `/api` to that Worker. Local D1 remains separate from production.

`npm test` covers architecture, framework behavior, database queries and module state. `node tests/d1-browser.js` proves database changes reach the UI and checks failures/retries. `npm run test:browser` checks existing interactions and the approved landing visuals.

`npm run deploy` builds the whole application, applies any pending shared migrations and deploys one Worker plus its assets. There is one release/version for all backend modules. Merge the working branch into `main` to include the architecture in GitHub-triggered deployments.
