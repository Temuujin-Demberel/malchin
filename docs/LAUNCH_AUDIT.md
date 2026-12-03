# Production launch audit — 3 December 2026

Historical code audit before the live inspection. The owner subsequently selected an invited pre-launch on the existing deployment, with separate staging deferred. [PRELAUNCH.md](PRELAUNCH.md) supersedes this document's remote-state assumptions and staging prerequisite; it records the actual serving version, D1 state, backup and migration rehearsal.

**Disposition: prepared for an approved staging trial; not approved for public production launch.** The owner confirmed `malchin.store`. `staging.malchin.store`, `auth.malchin.store` and `staging-auth.malchin.store` are proposed configuration choices, not verified DNS or provisioned services. See [launch commands and gates](LAUNCH_RUNBOOK.md), [staging acceptance](STAGING_CHECKLIST.md), and [actual local evidence](VERIFICATION.md).

## Commit and working-tree audit

The audited branch is `codex/marketplace-implementation`. Its initial implementation consists of the following four commits after `18f1218`. Review covered their diffs, active source, SQL, scripts and tests, not only commit messages. At audit start the only uncommitted entry was the untracked `MALCHIN_CODEX_IMPLEMENTATION_BRIEF.md`; it was preserved and excluded from commits.

| Commit | Review result |
| --- | --- |
| `9b0396c` — typography/navigation | Uses the existing type tokens and Malchin JS. Dropdown/mobile controls support keyboard, focus, outside dismissal and route changes. Shared footer and Cyrillic typography remain intact. Browser regression evidence is recorded separately. No framework replacement. |
| `5736dc7` — accounts/onboarding | Salted scrypt, opaque hashed sessions, strict origin checks and persisted approval flow are present. Found a login/reset race: a login could read the old password hash, finish hashing after reset, then create a valid session. Fixed by conditioning session insertion on the same password hash, verification state and role. Token expiry is now checked after hashing. |
| `be4828e` — marketplace | Server prices, ownership, conditional versions, atomic reservation/order batches and idempotency are implemented. Found category/stock-capacity cancellation edge cases; fixed with new migration 0006 and Catalog's completion command. Found lost browser retry state on reload; added an unresolved-request marker and history check before starting another request. |
| `b5c082e` — documentation/tooling/admin | `ws` override is in the application lockfile. Existing administrator helper is local-only, not a production bootstrap. Added a SQL preparation tool with no execution capability and an atomic role-change revocation/audit trigger in 0007. Historical verification is retained, with fresh results separately recorded. |

Additional local fixes: Resend requests now have a 10-second timeout, refuse redirects, and require a provider receipt; failed sends invalidate their token. Worker API and static assets receive no-referrer, nosniff, anti-framing and restricted object/base headers. The CSP is intentionally partial: it is not a complete script execution policy or an XSS certification.

## Migration compatibility

0001–0005 are byte-for-byte identical to `b5c082e`; no applied file was edited. Tests upgrade databases at each boundary 0001, 0002, 0003, 0004 and 0005, preserving pre-existing public/private/sample/real records, all old fields, zero and maximum-safe legacy prices, free-form weights and custom IDs. Foreign-key and integrity checks pass. A fresh local workerd/D1 instance accepted all seven migrations. These are compatibility tests, **not an inspection of the production database**.

| Migration | Effect and compatibility |
| --- | --- |
| 0002 | New account/session/token/limit/audit/application/membership tables and indexes. Existing sellers/products are untouched. No seeded account, admin, password or automatic ownership assignment. Existing manual tables with conflicting names would require investigation before applying. |
| 0003 | Adds product columns with valid defaults; creates variants, reservations, immutable order snapshots and inventory triggers. Existing rows retain their prices/weights/statuses. Stock defaults to zero and no variants are invented, so old real listings need deliberate onboarding before becoming purchasable. The nullable creation key permits existing rows. Legacy prices can exceed the new variant limit: review them, do not coerce them. |
| 0004 | Adds expiry/audit indexes only; no data mutation. Index creation and ALTER checks can take time on large data, so rehearse against a representative sanitized snapshot. |
| 0005 | Adds the order write guard. A zero-row order insertion aborts its reservation batch. No existing business row changes. |
| 0006 — new | Adds reservation `consumed`, marks existing completed allocations consumed, indexes pending allocations, prevents restocking beyond cancellation capacity, prevents category changes after any reservation and prevents terminal allocations being released again. Only the new field is backfilled; historical orders and stock remain unchanged. Existing anomalies are reported by preflight and must be resolved before migration, not silently repaired. |
| 0007 — new | Adds a role-change trigger. Future promotion/demotion atomically revokes sessions and email tokens and appends `account.role.admin/customer`. Does not change anyone's existing role or credentials. The event identifies the target account; the external release record must identify the privileged Cloudflare operator. |

Preflight SQL is provided in `scripts/preflight-legacy.sql` and `scripts/preflight-marketplace.sql`. Run only the latter when 0002–0005 exist. Check the actual remote migration ledger and schema against reviewed files, including any manually created indexes/triggers. Stop on unexpected names, foreign-key violations, orphan reservations, incompatible units or insufficient cancellation headroom. Migration files are forward-only, not idempotent SQL to re-run manually. Wrangler's migration ledger must control application.

Old public-read code can read the expanded catalog, but an older marketplace Worker will not mark completed allocations consumed. Do not roll back to a version with known authentication defects or run old/new writers simultaneously. Migration 0006 must precede the new Worker. Protect writes during the release; database restoration after new orders exist requires reconciliation and explicit approval.

## Security review

| Control | Evidence and remaining limit |
| --- | --- |
| Passwords | scrypt N=16384, r=8, p=5, random 16-byte salt, 32-byte output; 12–128 characters. Constant-work missing-user hash and byte comparison. No password logs or default credentials. Benchmark production CPU/memory and concurrent abuse before opening access; local timing cannot prove Workers plan capacity. |
| Sessions | Random 256-bit tokens; only SHA-256 digests in D1. Seven-day absolute expiry, HttpOnly, Secure, SameSite=Lax, Path=/, `__Host-` cookie without Domain. Login rotates the requesting session; logout revokes it. Reset/verification revoke all sessions; role changes revoke sessions and pending email tokens. No session listing/revoke-all UI or idle timeout. |
| Email tokens | Random 256-bit, purpose/user bound, hashed in D1, 30-minute expiry, single-use transactional consumption. Verify/reset links use the configured origin and URL fragment; the client removes the fragment token from history and requires submission rather than consuming on link GET. Reset also verifies email ownership. Consuming one invalidates that user's other outstanding email tokens. |
| Mail reliability | Provider receipt means acceptance, not inbox delivery. Missing configuration, HTTP rejection, malformed receipt and transport failure are errors; the token is deleted. A provider may accept just before timeout, yielding an unusable email link; request another link. No durable outbox, bounce webhook or delivery dashboard in the application. |
| CSRF/CORS | Every protected mutation checks exact `AUTH_ORIGIN`, rejects cross-site Fetch Metadata, accepts JSON only and limits body size to 16 KiB. No wildcard CORS or credentialed cross-origin API. GET does not mutate. Cookies are host-only, so staging/prod sessions are separate. Origin headers are not authentication; server session/role/ownership checks remain necessary. |
| Rate limiting | Persistent D1 fixed windows: per-IP/action 30 attempts/15 minutes; per-email/action 8 for register/login/reset/verification; token submission has the IP limit. Returns 429 and Retry-After. CF-Connecting-IP is trusted at Cloudflare ingress. This is not a global abuse limit, account lockout policy or protection against distributed registration/stock hoarding. Add and verify edge controls and alerts before broad launch. |
| Authorization | Verified accounts required for orders/onboarding. Approved seller membership owns listing and seller-order operations; customers see/cancel only their eligible orders. Admin role checked server-side. Samples never acquire memberships automatically or become orderable. Seller edits cannot clear admin moderation. Values are bound; browser-supplied prices/totals/roles are rejected. |
| Operational access | No public bootstrap endpoint. No built-in MFA, suspension workflow, credential-stuffing detection or seller notification service. Require MFA on operator email, Cloudflare and Resend accounts; decide whether application MFA is a launch requirement. Protect staging with Cloudflare Access. Hash routes such as `#/admin` cannot be used as edge access-control paths. |
| Headers/data | API responses are no-store. Static assets and APIs have anti-framing/referrer protections. User content uses text APIs; dynamic HTML is restricted to trusted templates. Private contacts/addresses exist in D1 order snapshots; define access, retention, backup encryption and deletion procedures. Do not log cookies, request bodies, email tokens or passwords. |

## Orders, inventory and failure semantics

- Each order covers one listing/variant. Integer MNT total is `unit_price × quantity + one delivery fee`; pickup has zero delivery fee. Whole livestock consumes two half-units; half consumes one; dairy consumes one item. Weight is informational, not per-kilogram pricing. No tax/discount/payment calculation is implied.
- A D1 batch reserves stock and writes the order together. Version/stock guards reject stale or competing requests; failures roll back stock, reservation and order. Separate guarded listing edits cannot restore already-reserved inventory. Tests cover whole/half competition, simultaneous identical requests, injected write/release failures and cancellation versus confirmation.
- Idempotency is scoped to customer and request key. Identical retries return the same persisted order; a changed payload with that key returns 409. Losing an HTTP response does not undo a committed order. The browser retains the key while the form is open; an ID-only sessionStorage marker requires checking order history after reload. Blocked storage, another tab/device or a deliberately new request does not provide cross-device intent deduplication.
- Cancellation restores stock once. Customers can cancel only pending confirmation; sellers/admins may cancel pending, confirmed or ready orders. No cancellation after dispatch/completion. State changes use expected-status compare-and-set; stale retries return 409, so reload history to learn the committed state. Completion consumes inventory permanently. No payment status can be changed from `unpaid`.
- An approved seller can still create a duplicate listing after an ambiguous create response: listing creation has no client idempotency key. Operators must check their listing dashboard before retrying creation. Listing edits, order snapshots and lifecycle actions have separate concurrency guards.

## Remaining demonstrations, content and links

Source review covered the active homepage, routed modules, component entry point and event handlers; browser suites exercise navigation, footer, search, saved items, drafts and recoverable missing routes.

| Surface | Current behavior / launch decision |
| --- | --- |
| Four 0001 sellers/products | Explicit samples, zero purchasable stock/variants. Static homepage fallback also contains these names/prices; active JS fills real catalog IDs and hides fallback during loading/failure. Decide whether to archive samples for the public launch; do not delete seed history or call them verified inventory. |
| Product/hero/category art | Existing representative artwork; sellers choose among four pictures. Real photo uploads are absent. Details/editor disclose representative images, but thumbnails alone do not prove the animal pictured. Require accepted representation wording or real photos before public inventory launch. |
| `components.html`, dialog views | Public component laboratory retains explicit validation-only seller and simulated order dialogs. It does not register/order and says so. Remove it from the public asset release if a public lab is unwanted; currently still shipped. `legacy-react/`, old preview/reference files are not the active runtime. |
| Saved items and drafts | Browser-local conveniences. Drafts do not reserve stock or place orders. Persisted requests have separate UI and explicit unpaid status. |
| Success states | Account/application/order success follows a persisted server response. Order message says request saved, not payment/dispatch complete. Email message denotes provider acceptance, not guaranteed delivery. Local mail mode explicitly says no email was sent. Seller/admin lifecycle statuses are human assertions, not courier/payment evidence. |
| Navigation/footer | Existing links point to supported routes/sections; no empty `href="#"`, fake support/social contacts, payment links or legal-policy links were found in the active site. Missing products and unknown routes recover explicitly. Approved support details, privacy, terms and returns pages are **absent**, not completed by the working footer. |
| Delivery/animations | Manual seller status transitions, free-text area and flat fee; no courier API, tracking, booking, coverage validation or delivery guarantee. Hero rotation and the requested GSAP delivery story remain planned. |

## Business decisions requiring an owner

| Decision | Current code | Required approval/operating procedure |
| --- | --- | --- |
| Unpaid order requests | Reserve immediately, remain unpaid even when completed; no timeout | Explicitly approve an unpaid request pilot or block launch until payments exist. Set response deadline, stale-order review owner, reservation expiry policy and abuse limits. No automatic expiry job exists. |
| Payments and refunds | No payment capture, reconciliation or refund endpoint | Choose supported off-platform payment method and records, or implement a provider. Define who collects money and handles disputes/refunds. Never mark a cancellation as a refund. |
| Cancellation | Customer pending-only; seller/admin before dispatch; stock restored | Approve deadlines/fees, handling of packed/perishable stock and exceptional post-dispatch returns. Physical restock may require seller adjustment; software restoration is not food-safety approval. |
| Delivery/pickup | Free-text area, per-order fixed fee, manual status | Approve zones, lead times, cold-chain responsibility, failed delivery, proof of handover and pickup instructions. No distance-based fee or automatic coverage check. |
| Pricing/stock | Fixed whole/half/item price; informational weight | Define live/carcass weight meaning, half allocation, minimum quantities, taxes/invoices and permitted price changes. Orders retain agreed snapshots. |
| Seller review | Email proof plus manual application approval | Name reviewers; establish identity/quality/food-safety requirements and suspension/escalation procedure. Email verification is not seller quality certification. |
| Support/privacy | Contacts, retention, deletion and legal documents missing | Supply approved text and working support channel; implement required pages/consent and data-request handling before public launch. No jurisdictional compliance certification is claimed. |

The release owner must record a go/no-go decision against every gate in the runbook. Passing local tests does not settle these business decisions or authorize a deployment.
