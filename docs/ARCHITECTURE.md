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
    http --> auth[Auth server module]
    http --> orders[Orders server module]
    orders --> catalog
    orders --> auth
    sellers --> auth
    catalog --> projection[Sellers public read contract]
    sellers --> projection
    catalog --> db[(One D1 database)]
    projection --> db
  end
```

## Module ownership

| Module | Owns | Public contracts | Storage |
| --- | --- | --- | --- |
| Auth | Accounts, credentials, sessions, verification/reset, throttling and audit statements | `accountPage`, `authAPI`, `requireUser`, `checkOrigin`, `auditStatement` | D1 `users`, `sessions`, `auth_tokens`, `phone_challenges`, `auth_limits`, `audit_events` |
| Catalog | Public catalog, owned listing writes, variant prices and shared stock reservations | Catalog readers/renderers, `catalogAPI`, `marketplaceCatalogAPI`, purchase/reservation read contracts and reservation commands | D1 `products`, `product_variants`, `product_reservations`, write guards |
| Sellers | Public seller visibility, private onboarding and approved membership | `onboardingPanel`, `sellersAPI`, `publicSellerReadModel`, `onboardingAPI`, `sellerForUser` | D1 `sellers`, `seller_applications`, `seller_memberships` |
| Saved | Saved product IDs and saved-list view | `createSavedStore`, `savedPage` | Browser `malchin:favorites` |
| Orders | Local drafts and real immutable order requests, pricing snapshots and fulfillment state machine | `createOrdersStore`, `ordersPage`, `checkoutPanel`, `remoteOrdersPage`, `ordersAPI` | Browser `malchin:drafts`; D1 `orders`, write guards |

Saved items and drafts remain browser-local. Accounts, approved seller membership, owned listings and submitted unpaid order requests are now persisted in D1. Payments and external courier booking are not implemented. See [implementation and release requirements](IMPLEMENTATION.md).

The Worker composes `GET /api/auth/me` from Auth's `currentUser` and Sellers' `sellerForUser` public contracts, adding a verified membership-derived `canSell` flag. This avoids a cyclic Auth → Sellers import and does not replace authorization on protected endpoints. The browser composition root consumes Auth's `getAccount`, injects Sellers' `getSellerAccount` into the account dashboard, and owns role-aware shell navigation in `src/app/workspace-nav.js`. Shared workspace helpers contain presentation only. Submitted orders and local drafts are separate tabs owned by Orders.

Catalog also owns `listing_photos`, `photo_upload_limits`, its image validator/editor, and R2 object lifecycle through the `MEDIA` binding. Its public server exports `photoAPI` and `cleanupPhotos` are called by the Worker composition root. The uploaded-image namespace is `/images/uploads/`; it remains inside the existing product image-path constraint. The hourly Worker event and post-save background work invoke bounded cleanup. D1 attachment triggers and a durable deletion queue coordinate photo references with nontransactional R2 operations. No new service, framework or deployment is introduced.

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
      client/index.js           # Persisted onboarding view exports
      server/index.js           # Seller HTTP API and published read contract
      server/repository.js      # Seller SQL and visibility policy
    saved/client/               # Public API and private saved-state commands
    orders/client/              # Local drafts, checkout and order dashboards
    orders/server/              # Immutable order requests and state transitions
    auth/client/                # Login, registration, verification and reset UI
    auth/server/                # Credentials, sessions, roles and tokens
  shared/                       # Formatting, generic matching, storage and HTTP mechanics
  components/                   # Reusable presentation-only Web Components
  framework/                    # Malchin JS DOM helpers, signals, hooks and router
  tokens/                       # Primitive, brand, semantic and component tokens
worker/index.js                 # Server composition root
migrations/                    # One ordered migration history for the shared database
```

## Boundary rules

The browser composition root injects Sellers' `onboardingPanel` into Auth's unified account view; Auth does not import Sellers. Auth owns phone/password credentials and SMS challenge lifecycle. Shared SMS transport owns no business SQL.

1. Other modules and composition roots import only a module's `client/index.js` or `server/index.js`. Repository files, stores and renderers are private implementation details.
2. Client code cannot import server code. Server code cannot import browser code. Public entries are split by runtime so the frontend cannot accidentally bundle database access.
3. Shared utilities, framework and generic components do not import application modules. Module dependencies must remain acyclic. Modules cannot import composition roots.
4. Catalog owns SQL on `products`; Sellers owns SQL on `sellers`. A shared database does not grant unrestricted cross-module table access.
5. Catalog consumes Sellers' explicit `publicSellerReadModel`: a fixed SQL projection of public fields and public rows. This permits one efficient paginated query while keeping the seller table schema and visibility predicate inside Sellers. It is a read contract, not permission to write another module's table. User input is always bound separately.
6. Backend collaboration is in-process through JavaScript imports. No internal HTTP calls, separate Workers, message broker or distributed transactions are required.
7. Modules own business state and commands. The browser root composes their public commands, routes and layout. Catalog getters return snapshots of frozen product records; persisted UI state is read through snapshots.

Current module dependencies: Saved → Catalog; Orders → Catalog, Sellers and Auth; Catalog → Sellers and Auth; Sellers → Auth. The seller form receives category choices from the composition root. Catalog detail pages receive the Orders checkout renderer through the composition root rather than importing Orders, avoiding a cycle. Admin UI is a composition view under `src/app/`. All cross-module imports use public client/server entries.

`npm run check:architecture` enforces public-entry imports, runtime/layer boundaries, acyclic module dependencies and table ownership. `npm run build` runs that check before Vite, so the existing Cloudflare build command enforces the rules too. These are source-level guardrails, not a security sandbox; changes to the shared read contract still require review.

## Request example

1. Catalog's browser resource calls `GET /api/products`.
2. The single Worker dispatches to Catalog's public server API.
3. Shared HTTP mechanics validate pagination; Catalog's repository selects published products joined to Sellers' published public projection.
4. D1 returns data to the browser. Catalog publishes a complete snapshot, then the shell renders the page through module contracts.
5. Search and autocomplete operate on the loaded snapshot locally. A favorite action calls Saved's command; an order-draft action calls Orders' command.

Existing public GET/HEAD catalog URLs and browser storage keys remain compatible. Versioned migrations 0002–0005 add accounts, onboarding, inventory and orders; migration 0001 is unchanged. Private reads/writes enforce server-side sessions and ownership independently of UI state. Catalog-owned reservation triggers and Orders-owned write assertions execute atomically within a D1 batch, including rollback on zero-row order creation.

## Development and release

Launch hardening preserves these boundaries: Orders calls Catalog's public `consumeReservationStatement` when completing an order, and Catalog owns the reservation lifecycle guards in migration 0006. Auth owns role/session/token/audit behavior in 0007. Release/initial-admin scripts are offline operator tooling, not public endpoints. Staging uses a separate Worker instance and D1 binding of the same modular application; it does not introduce another service architecture. See [LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md).

Use the same [D1 development setup](D1.md): build assets, run the local Worker on port 8787, and run Vite for hot reload. Vite proxies `/api` to that Worker. Local D1 remains separate from production.

`npm test` covers architecture, framework behavior, database queries and module state. `node tests/d1-browser.js` proves database changes reach the UI and checks failures/retries. `npm run test:browser` checks existing interactions and the approved landing visuals.

`npm run deploy` builds the whole application, applies pending remote migrations and deploys one Worker plus its assets. There is one release/version for all backend modules. Running it, merging/pushing deployment-connected `main`, or applying remote migrations requires explicit user approval. Local implementation has not been deployed.
