# Marketplace implementation — 2026-12-03

## Seller photos — 8 December 2026

Connected the existing listing editor to private R2 through Catalog-owned upload, read and deletion endpoints. Sellers can preview JPEG/PNG/WebP images, save a normalized cover photo, retain it when editing, replace it or return to a representative image. Upload retries and failed listing saves recover without duplicating the upload. Draft photos remain private; public image access follows the current listing/seller visibility.

New migration 0010 adds photo metadata, rate counters and ownership/cleanup triggers without changing migrations 0001–0009 or rebuilding existing tables. Worker cleanup handles replacements, abandoned uploads and failed deletes; release configuration includes its hourly trigger. See [R2.md](R2.md) for limits, security, recovery, exact local commands and pending online acceptance. All storage verification was local; no deployment or remote migration occurred.

## R2 storage foundation — 8 December 2026

The private `malchin-media` bucket now exists in Cloudflare (APAC, Standard). Local Wrangler and generated production release configuration expose it as `MEDIA`. Local R2 object operations, release guards, the unit suite, build and deployment dry run passed. No live Worker deployment or D1 migration occurred. Product-photo upload and controlled image serving remain application work; the listing image picker is unchanged. See [R2.md](R2.md) and [verification evidence](VERIFICATION.md).

## Account and marketplace workspace — 8 December 2026

Implemented locally in `malchin-figma-code` on `codex/marketplace-workspace`.

- The header reflects the authenticated account. Approved sellers see their listings and incoming orders; customer purchase history remains available in the workspace. Login/signup and SMS verification keep the countryside scene. Verified accounts use a responsive dashboard.
- An approved seller opening `#/account?view=onboarding` goes directly to `#/seller/listings`. Pending/rejected applications retain their status and recovery path. The approved screen no longer prints internal review notes such as the local fixture marker.
- Account, listing and order pages share navigation, sans-serif headings, compact actions, status badges and mobile layouts. Listing summaries use actual server data. Images remain explicitly representative; this does not implement uploads or R2.
- Listing editing groups product details, price/stock, fulfillment and publication. Dairy hides/disables livestock fields; unavailable delivery hides/disables its fee and saves zero. Server validation, membership/ownership and optimistic version checks remain authoritative.
- `#/orders` shows submitted requests; `#/orders?tab=drafts` shows browser-local drafts. Creating a draft opens that tab directly. Drafts do not submit requests or reserve stock. Fulfillment buttons describe the action, with clear order status, receiver, delivery and unpaid information.
- `/api/auth/me` adds `canSell`, composed by the Worker from verified Auth identity and Sellers membership. Browser navigation grants no permissions. A regression verifies loss of verification or membership removes this capability and seller access.

No migrations, deployment bindings or production records changed. No push, merge or deployment was performed. [VERIFICATION.md](VERIFICATION.md) records executed checks and remaining limitations.

## Separate name fields — 6 December 2026

Customer and seller signup now require separate `Овог` (`lastName`, family-name autofill) and `Нэр` (`firstName`, given-name autofill) inputs. Both are validated and stored separately in D1, and prefilled separately in seller onboarding. Applications retain their own name snapshot, including when a rejected application is edited. Display names remain composed in surname/given-name order for existing account, seller and administration views.

Additive migration `0009_separate_names.sql` adds nullable name components to users and applications. Existing combined display names are preserved without guessing a split; legacy users enter the two components when applying. New registration and application writes require both components (1–49 trimmed characters each). Existing migrations are unchanged. Deploy this code with migration 0009 after approval; this change was applied only locally.

## Unified phone signup — 5 December 2026

This supersedes the December 4 account-route and email-signup descriptions below. Customer/seller choice, phone/password registration, SMS verification, recovery and embedded seller location onboarding are all under `#/account`. Legacy `#/sell` redirects to the unified choice. Header, homepage and footer links enter that flow. New signup accepts no email; existing email accounts are preserved for compatibility.

Migration 0008 adds phone authentication without rewriting 0001–0007 or rebuilding the users table. Verification, reset, throttling, role revocation and seller phone ownership are enforced by the Worker. The composition root injects Sellers' public `onboardingPanel` into Auth, preserving module boundaries and Malchin JS.

See [PHONE_AUTH.md](PHONE_AUTH.md) for compatibility, SMS configuration, local commands, administrator bootstrap and online acceptance. Real SMS delivery requires provider configuration and remains unverified. Fresh local test evidence is at the top of [VERIFICATION.md](VERIFICATION.md). No push, remote migration or deployment was performed. The sections below describe earlier implementations.

## Account design — 4 December 2026

**Navigation correction:** the header now consistently reads “Нэвтрэх / Бүртгүүлэх” and links directly to `#/account` on every page. It no longer shares a click handler with seller onboarding or changes its destination/label based on the current route. The separate homepage “Малчнаар бүртгүүлэх” action explicitly links to `#/sell`. Both are native links, and the mobile account menu also opens `#/account`.

**Seller-entry follow-up:** the first version styled `#/account` but left the homepage's seller-registration button leading to the older `#/sell` layout. The same scene now wraps `#/sell`, including guest signup/login choices, unverified-account guidance, the persisted phone/location application, application status and recoverable errors. The guest links open the appropriate seller/customer account form directly. Both routes retain the same authentication and approval requirements. The screenshot's local API error was traced to Vite running without the Worker on port 8787; the isolated local Worker was restarted.

Implemented the supplied countryside account-screen reference locally on `codex/account-design`, branched from the clean `main` checkout at `4ce00e5`. This is a UI change using Malchin JS; it does not alter the Worker, authentication contracts, migrations, deployment configuration or the homepage artwork.

- `#/account` now presents a welcome screen with login and create-account actions. `?view=login`, `?view=choose`, and `?view=register&type=seller|customer` support direct links and browser history. Authenticated users retain their account dashboard.
- `src/account.css` owns the account-only countryside scene, dark transparent header, cream form cards, red actions, line icons and responsive layouts. The existing approved artwork is mirrored through CSS. Shared navigation and footer remain available; leaving the route removes its shell styling.
- Registration offers seller/customer paths, password visibility and matching password confirmation. Both paths persist accounts through the existing API. Selecting seller does **not** grant a seller role: the interface explains email verification, followed by the existing phone/location application and administrator approval.
- The reference's phone login and remember-me checkbox are intentionally not simulated: the existing email/password login and session policy remain authoritative. No unpersisted phone/location fields were added to account creation.
- Verification, password recovery/reset, logout, local mail-test links, recoverable errors and pending-submit protection remain functional. Password confirmation is validated locally and excluded from API payloads.

Fresh tests and visual evidence are recorded in [VERIFICATION.md](VERIFICATION.md#account-design--4-december-2026). No push, merge, remote migration, DNS change or deployment was performed.

**Current release direction:** controlled invited testing on the already deployed `malchin.store` Worker and its existing D1. Separate staging is deferred. [PRELAUNCH.md](PRELAUNCH.md) records the live catalog-only version, missing marketplace migrations/mail configuration, real database backup, local upgrade rehearsal and approval-gated online test procedure. The implementation history below describes local work, not what is currently online.

Branch: `codex/marketplace-implementation`. All work and migrations were local. No push, merge, remote migration, Cloudflare setting change or deployment was performed. The pre-existing untracked `MALCHIN_CODEX_IMPLEMENTATION_BRIEF.md` was preserved.

Initial implementation results: **28 unit/integration tests, 9 main browser groups, 8 Phase 1 groups, 5 marketplace groups, auth/reset workflow, navigation/touch/reduced-motion checks, 4 D1 browser groups and 6 built-page smoke routes passed**. These precede the launch audit. See the latest [VERIFICATION.md](VERIFICATION.md) section for fresh results and limits. Initial smoke tests used `.wrangler/implementation-test-final`; the setup below uses the reusable `.wrangler/implementation-test` path.

## Launch preparation follow-up

The [four-commit audit](LAUNCH_AUDIT.md) records findings, migration compatibility, security limits, demonstrations and required business decisions. The [launch runbook](LAUNCH_RUNBOOK.md) specifies `malchin.store`, proposed isolated staging, exact variable/secret names, provider/DNS requirements, secure administrator bootstrap and approval-gated commands. The [staging acceptance checklist](STAGING_CHECKLIST.md) remains unexecuted remotely.

Safe local fixes guard login against a concurrent reset/role change, validate/time-bound provider acceptance, add API/static security headers, preserve cancellation capacity and stock units, and block silent checkout resubmission after an ambiguous response and reload. Migrations 0006/0007 add inventory lifecycle guards and atomic role-change session/token revocation plus auditing. All original migration files and production bindings remain unchanged. The generated release configuration and bootstrap SQL perform no remote action; the initial-admin SQL also refuses a database missing its revocation/audit trigger.

## Implemented behavior

- Header navigation now uses a real button-controlled category disclosure. Enter, Space, Arrow Down, Escape, outside click, focus departure and route changes work; each cloned header has unique control IDs. Header links/buttons share a 15px/700 sans-serif contract and restrained keyboard focus. Existing Segoe UI and Times New Roman stacks preserve Mongolian glyph coverage. Footer links now reach actual account, seller and order pages; there are no invented contacts or legal links. Existing footer layout was retained and refined.
- Accounts persist in D1: normalized unique email, password registration, login, logout, current session, email verification and password reset. The browser never stores passwords or session tokens in localStorage. Passwords use the maintained `@noble/hashes` scrypt implementation (`N=16384,r=8,p=5`, random 16-byte salt). Passwords are 12–128 characters. Sessions use random 32-byte opaque tokens; only SHA-256 token digests are stored. HTTPS cookies use `__Host-`, Secure, HttpOnly, SameSite=Lax, Path=/ and seven-day expiry. Login rotates the current session; verification/reset revoke all sessions. Email tokens expire after 30 minutes and are consumed atomically once.
- JSON-only mutation endpoints enforce size/field validation and exact configured Origin. D1-backed throttling covers registration, login, recovery, token consumption and verification sending. Throttle keys are digests rather than raw emails/IPs. No permissive CORS policy was added. Public requests cannot set roles.
- Every public signup is a customer. Verified customers submit private seller applications. Applications persist as pending; only an authenticated verified administrator can approve/reject them. Approval creates a new non-sample seller and membership atomically. No sample seller is adopted. Rejected applicants can correct/resubmit. Seller capability comes from membership, not a client role or a public signup field.
- Approved sellers create, edit, publish and archive only their listings. Server validation covers category, integer prices, stock, weight in integer kg, age in months, locality, fulfillment and image choices. Optimistic versions prevent stale edits restoring sold inventory or overwriting another edit. Admin moderation blocks public reads and ordering; owners cannot override it.
- Livestock supports explicit whole and/or half variants with separate integer MNT prices. Whole consumes two stock units; half consumes one from the same pool. Dairy uses a unit variant. Catalog prices are labelled starting prices. Checkout shows exact variant and quantity totals plus a listing's per-order delivery fee. Prices are fixed per selected variant, not recalculated by an unverified carcass weight.
- Verified customers submit real D1 order requests, with immutable title, price, quantity, fulfillment, locality and recipient/contact snapshots. The server ignores no client pricing: extra price/total fields are rejected. Sample listings cannot be ordered. Conditional reservations, inventory triggers and order-write checks run within one D1 batch; unsuccessful writes roll back inventory. Idempotency keys return the same order on retries and reject changed payloads.
- Customers see only their orders and can cancel pending requests. Sellers see only orders for their listings; administrators have oversight. The state machine is pending confirmation → confirmed → ready → out for delivery (delivery only) → completed. Cancellation before dispatch restores stock exactly once. Payment state remains unpaid; there is no fake payment success. Requests do not expire automatically; sellers/customers must cancel unwanted reservations.
- Account, seller status, seller listings, seller orders, admin applications/moderation and admin order pages use Malchin JS/DOM helpers. New API operations expose pending/error/retry/success states. Real checkout precedes an optional collapsed local-draft section. Existing saved items and local drafts remain browser-local. Private lists are server-paginated and clients follow pages; the existing public catalog still loads a snapshot capped at 2,000 products.

## Source and schema

The one Worker, D1 binding, Vite and custom Malchin JS framework are unchanged. No React, Next.js, Express or Vercel migration was introduced.

| Area | Files |
| --- | --- |
| Header/footer/type | `index.html`, `src/navigation.css`, `src/typography.css`, `src/footer.css`, `src/pages.css` |
| Routing/composition | `src/main.js`, `worker/index.js`, `src/app/admin-page.js` |
| Accounts | `src/modules/auth/{client,server}/`, `src/shared/server/email.js` |
| Onboarding | `src/modules/sellers/client/page.js`, `src/modules/sellers/server/onboarding.js`, server public index |
| Listings | `src/modules/catalog/client/manage.js`, client detail/pages/public index, `server/manage.js`, repository/public index |
| Orders | `src/modules/orders/client/marketplace.js`, client public index, `src/modules/orders/server/index.js` |
| Shared mechanics | `src/shared/client/api.js`, `src/shared/server/validation.js`, `src/shared/ui/forms.js`, `src/shared/ui/page.js`, `src/shared/format.js`, `src/components/product-card.js` |
| Tests | `tests/auth.test.js`, `tests/marketplace.test.js`, `tests/helpers/database.js`, `tests/auth-browser.js`, `tests/marketplace-browser.js`, `tests/navigation-browser.js`, updated browser, D1 and architecture suites |
| Tooling | `scripts/grant-admin-local.js`, `package.json`, application `package-lock.json`, `.gitignore` |

`0001_catalog.sql` is unchanged. Forward migrations:

- `0002_auth.sql`: users, sessions, email tokens, throttles, audit events, seller applications/memberships.
- `0003_marketplace.sql`: product inventory/version/fulfillment attributes, variants, reservations and inventory triggers; immutable order snapshots and indexes.
- `0004_auth_maintenance.sql`: indexes for expired-auth cleanup and actor audits.
- `0005_order_write_guards.sql`: transactional assertion that a reservation actually produced an order.
- `0006_inventory_lifecycle.sql`: completed allocation tracking, cancellation capacity and immutable ordered-product categories.
- `0007_role_session_revocation.sql`: atomic session/token revocation and audit event on privileged role changes.

Auth owns users/sessions/tokens/throttles/audit SQL; Sellers owns sellers/applications/memberships; Catalog owns products/variants/reservations; Orders owns orders. Orders consumes Catalog's fixed purchase/reservation read contracts and prepared reservation commands. Sensitive seller review, moderation and order-state mutations append audit events in their D1 batch. Architecture tests enforce the expanded ownership map and acyclic public-interface imports.

## Local setup and test transport

Run from `malchin-figma-code/`, using Node >=22:

```powershell
npm ci --cache .npm-cache
$env:WRANGLER_LOG_PATH="$PWD/.wrangler/logs"
$env:WRANGLER_REGISTRY_PATH="$PWD/.wrangler/registry"
npm run db:migrate:local -- --persist-to .wrangler/implementation-test
npm run build
npm run dev:api -- --persist-to .wrangler/implementation-test --var AUTH_ORIGIN:http://127.0.0.1:5173 --var LOCAL_AUTH:1 --var LOCAL_EMAIL_TEST:1
```

In another terminal run `npm run dev -- --host 127.0.0.1`. Use the actual Vite URL for both `AUTH_ORIGIN` and `BASE_URL`. Restart the Worker after rebuilding if its static asset index is stale.

Local auth permits an insecure cookie **only** when `LOCAL_AUTH=1` and `AUTH_ORIGIN` is HTTP localhost/127.0.0.1. `LOCAL_EMAIL_TEST=1` additionally returns an in-memory test delivery in the requesting response; the local account UI explicitly says no email was sent and offers the test link. No raw token is written to D1 or logs. On an HTTPS/non-loopback origin, these flags cannot enable the test transport. Omit both flags in production.

To test administration locally: register and verify an account, get its UUID from `/api/auth/me`, then run `node scripts/grant-admin-local.js <uuid>`. This script has no remote mode and checks that the state path stays in the checkout. It only promotes an already verified local account and records a local bootstrap audit event. The integration suite bootstraps disposable local administrators for tests; there is no public admin registration or shipped admin password.

```powershell
$env:BASE_URL='http://127.0.0.1:5173'
$env:D1_TEST_STATE='.wrangler/implementation-test'
npm test
npm run test:browser
node tests/phase1-browser.js
node tests/navigation-browser.js
node tests/auth-browser.js
node tests/marketplace-browser.js
node tests/d1-browser.js
```

Marketplace tests create local accounts and archive their test listings afterward. D1 regression tests temporarily edit the four original sample rows and restore their hardcoded seed values; never point them at a valuable local database. Tests use Edge on Windows. Reports/screenshots live in ignored `test-results/`.

## Production launch blockers and limitations

1. Production has **not** received these migrations or code. A release needs explicit approval, an appropriate D1 backup/export, migration review, a controlled deployment and a rollback/roll-forward plan. Existing deploy scripts implicitly run remote migrations; they were not executed.
2. Configure exact HTTPS `AUTH_ORIGIN`, verified sender `MAIL_FROM`, and the Cloudflare secret `RESEND_API_KEY` (or supply a compatible `MAILER.send` adapter). Delivery to an actual inbox, verification/reset URLs, domain/cookie behavior and sender reputation have not been tested. Without a mail provider, registration can persist but email verification and recovery return an honest unavailable error; seller onboarding and orders require verification.
3. Choose and approve a real operator account for initial admin privileges through a controlled privileged database action. Review seller identities and actual stock/pricing before publishing. The four seeds remain labelled sample data with zero orderable stock. All product images currently come from existing representative artwork; uploads/R2 and real listing photos are not implemented.
4. Confirm the deployed Workers plan/CPU allowance under production-like concurrent scrypt load. Local hashing and full request tests pass, but local elapsed time is not a production CPU budget or security audit. No production limits or bindings were changed. Independent security/load review and operational monitoring are still required.
5. Supply approved support contacts, terms, privacy, returns/cancellation and fulfillment policies. No business/legal promises or fake contact links were added. Delivery is a seller-defined area and flat per-order fee with manual status updates; there is no courier booking, tracking, payment provider, refund flow or tax invoicing. A launch must explicitly support this unpaid order-request model or add those integrations first.
6. Public catalog search remains client-side within the 2,000-record snapshot. Private dashboards follow offset pages; concurrent insertions during pagination may shift records until reload. There is no account email-change/deletion workflow, inventory reservation timeout or automated notification to sellers. These limits need operational handling and future work as usage grows.
7. Hero benefit rotation and the photorealistic GSAP delivery sequence remain planned. The implementation brief prioritizes Phase A–C, and no animation was implemented or claimed here.

## References used for implementation

- [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): selected scrypt parameters.
- [noble-hashes](https://github.com/paulmillr/noble-hashes): maintained Workers-compatible hashing implementation.
- [D1 batch semantics](https://developers.cloudflare.com/d1/worker-api/d1-database/): atomic ordered batches and rollback.
- [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email): optional external email adapter.
- [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr): pinned transitive development-tool dependency to patched 8.23.0 rather than downgrading Wrangler.
