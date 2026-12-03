# МАЛЧИН — Production implementation brief for VS Code Codex

**Date:** 2026-12-03  
**Workspace:** `D:\repos\malchin-website-source\malchin-figma-code`  
**Current framework:** Malchin JS, vanilla ES modules, Web Components, Vite, one Cloudflare Worker, D1/SQLite.  
**Source of constraints:** Existing workspace `AGENTS.md`; latest screenshots of desktop header and herder registration.  
**State:** Instructions for work in the CURRENT Windows repository. This document does not assert that code has been changed or deployed.

## Non-negotiable guardrails

1. Read the local `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/FRAMEWORK.md`, `docs/D1.md`, `package.json`, actual CSS entry points and `wrangler.jsonc` before edits. Respect modular boundaries and `npm run check:architecture`.
2. The project is NOT running React/TypeScript. Do not replace the custom framework with React, Next.js, Express, or another stack. `legacy-react/` is not the active frontend.
3. Before edits, show `git status`, current branch and relevant current files; preserve unrelated user work. Use a new non-deployment feature branch. Never push to `main`, deploy Workers, or apply `--remote` migrations without explicit approval.
4. Existing `migrations/0001_catalog.sql` is immutable migration history; write forward-only versioned SQL migrations. Keep all seed and `is_sample` distinctions.
5. No false-success UI: frontend validation is not account creation; browser draft is not a placed order; a product with a sample record is not verified livestock; a submitted order is not a paid order.
6. Never put secrets in repo/chat/logs. Prefer reliable, well-audited auth primitives compatible with Workers; no homegrown JWT signing or weak SHA-256 password hashes.

## Phase A — Fix screenshot artifacts, header, footer and navigation

A.1 **Trace actual loaded styles.** The active homepage loads `preview.css`, `preview-homepage.css`, `preview-marketplace.css`, `src/tokens/*.css`, `src/pages.css`. Identify cascade conflicts, duplicated selectors, font fallbacks, button UA styling, CSS specificity and route-dependent overrides. Fix underlying ownership rather than adding a global `!important` patch. Review all routed views.

A.2 **Typography.** Choose one Cyrillic-capable sans family and load it consistently (e.g. Inter with Cyrillic subset or Noto Sans); keep the existing approved display serif only for intended editorial headlines. Define coherent tokens for family, scale, weight and line height. Header nav ~14–15px at 700 weight, labels/CTA 700, logo as designed; don't unexpectedly make all body text bold. Ensure buttons, inputs, links, dialog, dropdowns inherit correct font. Test Mongolian Cyrillic at different browser widths and weights.

A.3 **Header.** Retain brand shape, cream background, outline and premium proportions. Match navigation baseline, consistent clickable areas, spacing and bold text. Audit the bright red rectangle around `Бүтээгдэхүүн`: if it is a leftover debug/hover/focus style, remove it; if it is keyboard focus, replace with a deliberate accessible `:focus-visible` indicator (do not remove keyboard accessibility). Active route styling should be restrained, never a jarring border. Make the dropdown work with mouse, keyboard (Enter/Space/Escape), touch, click outside and route changes; don't allow hover-only navigation. Test sticky behavior and responsive mobile menu.

A.4 **Footer.** Redesign as a restrained editorial/footer system matching cream, dark brown and muted red. Include prominent brand/one-sentence value, real working marketplace links, sellers CTA, support/contact links *only when configured*, legal/terms/privacy links *only when actual pages exist*, copyright, and neat mobile stacking. Avoid fabricated phone numbers, addresses, legal promises, social accounts or dummy `href="#"` links. Use accessible contrast, hover/focus states, consistent type scale.

A.5 **UI states.** Loading, empty, network failure, form errors and success must accurately reflect API results. Remove wording that implies seller registration is complete after client-side validation. Mobile widths 360px, 390px, tablet 768px, desktop 1280px and 1440px; test text wrap, overflow, dropdown, header, footer and forms. Preserve existing landing visual decisions outside this scope.

## Phase B — Authentication and seller onboarding: WORKING, persisted and secure

B.1 Inspect existing routes/server APIs and choose a Workers-compatible, maintained auth implementation (or proven password/session implementation) without violating module boundaries. Avoid introducing a large incompatible framework. Support **email/password register**, **login**, **logout**, **current-session endpoint**, and **email-verified password reset**. Account role choices from public request must not grant `admin`; seller onboarding is a separate application/approval flow. Decide whether public signup is automatically a `customer` account until approved for `seller` capabilities.

B.2 Add `migrations/0002_auth.sql` and further migrations as required. Model users, securely hashed password credentials, revocable sessions, verification/reset tokens (store token hashes and expirations), user-to-seller mapping/application status and indices/constraints. Use UUID-like opaque IDs and normalize email. Adapt schema to the ACTUAL existing `sellers` table; do not rewrite migration 0001 or silently alter seeded sample seller ownership. Avoid logging personal information.

B.3 Use Workers-compatible secure password hashing with salt and adequate cost, never plain or fast unsalted hashes. Sessions must use unpredictable opaque tokens, stored hashed server-side, in Secure + HttpOnly + SameSite cookies with correct Path and expiry; invalidate on logout, rotate appropriately; prevent fixation. Implement CSRF protection / verified Origin for state-changing cookie-auth requests, strict JSON validation, generic auth error messaging, rate limits on signup/login/reset and robust redirects. Disable unsafe wildcard CORS with credentials. Use Cloudflare secrets for email service/API keys, no static secret files in Git.

B.4 API contract (adapt naming to project router; never break existing GET/HEAD catalog endpoints):
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- Email verification endpoints as configured
- `POST /api/seller-applications` (authenticated, D1-persisted)
- `GET /api/seller-applications/me`
- Protected admin review action (grant seller privileges only after approval)

B.5 Replace screenshot demo on `#/sell`: logged-out user sees login/register CTA or appropriate form; valid form is not a success. Submit with pending UI, show error on 4xx/5xx, and ONLY display confirmed success when D1 persisted the submission (or verified account). Clear distinction between submitted application and approved seller. Add customer login/profile and seller application status. Keep all user-facing text Mongolian and accessible.

## Phase C — Make marketplace usable, without faking payments

C.1 Catalog and sellers: server-side authorization for writes; owner may create/edit/publish their own listings, administrator may moderate; customers cannot update any seller. Validate server-side product type, price, quantity, weight, locality, age and other existing filters. Sample listings remain unmistakably sample until verified.

C.2 Whole/half business model: represent variants explicitly (not just product-title text); choose pricing units with no floating-point currency errors (integer MNT), server computes totals; validate available quantity and chosen pickup/delivery. Protect against two concurrent orders purchasing the same scarce inventory. Only reserve/decrement stock in controlled transactional flows; D1 `batch()` can commit/rollback grouped statements, but require conditional inventory mutations and verify affected rows.

C.3 Real orders: `POST /api/orders` requires logged-in customer and stores order records and immutable item pricing/fulfillment snapshots in D1. `GET /api/orders/me` returns only customer's orders. Seller can read and update ONLY orders for their listings, via an explicit state machine (e.g. pending/confirmed/ready/out_for_delivery/completed/cancelled). Ensure idempotency and no duplicate order on retries. Do not say `Төлбөр амжилттай` unless an actual payment provider has verified the transaction; if no payment integration exists, offer honest order-request flow with `pending_confirmation` state.

C.4 Admin: protected route with server-side role check, seller approvals, listing moderation, order oversight. No public registration request may set admin privileges. Add audit logging for sensitive actions without logging passwords/tokens.

C.5 Operational: real support/contact information, terms/privacy/returns only with approved business copy, clear delivery/collection policy, configurable location and fees. Use R2 for uploaded media if later needed (do not store photo binary in D1). Do not invent unconfigured integrations.

## Phase D — Tests, acceptance and release readiness

D.1 Run `npm run check:architecture`, `npm test`, `npm run build`; run the local Worker with `npm run dev:api` and Vite with `npm run dev`. Test local D1 migrations with `npm run db:migrate:local` (or the existing confirmed script). For browser tests on Windows PowerShell:

```powershell
$env:BASE_URL = "http://localhost:5173"
npm run test:browser
```

D.2 Add end-to-end browser and Worker/D1 tests proving:
- Header and dropdown work with mouse, keyboard and mobile touch; no typography jump / red debug rectangle; footer links go to real pages.
- Register => D1 user created => session cookie set => `/api/auth/me` returns the correct user => logout revokes session => protected endpoints reject anonymous requests.
- Invalid credentials, rate limits, email uniqueness, validation errors and CSRF protection are handled. A public request cannot create admin.
- Seller application remains pending until admin approval; seller cannot edit another seller's products.
- Customer creates a D1 order with server-calculated price; sees only own orders; seller sees only matching orders; incorrect stock/variant and repeated order requests are rejected safely.
- Existing catalog, search/sort, saved items and local drafts do not regress.
- No sample product/seller claims, fake payment success, or phantom order success appear in production UI.

D.3 Before any release: request approval; take appropriate D1 backup/export/snapshot; review and apply remote migrations consciously; verify deployments/secrets/domain/cookie behavior; check production auth and live APIs with test accounts; keep rollback plan. Existing scripts may implicitly run remote migrations (`deploy:worker`) — NEVER execute on `main` without approval.

## Required report after each phase

Provide: current branch, files changed, exact bugs reproduced/fixed, screenshots or browser-test evidence for desktop/mobile, schema migrations created, tests actually run with pass/fail counts, what still uses mock data, configuration still needed, deployment status. Do not claim production is ready until core accounts, seller approval, listings and orders work on live Cloudflare with appropriate configuration.

## Initial Codex instruction to execute, not merely plan

Read local `AGENTS.md` and this brief. **Implement Phase A fully** in the existing Malchin JS repository, preserving unrelated work; run UI/browser tests and build. Then **implement Phase B** on a separate feature branch or distinct commits with D1 local migrations and auth tests. Do not stop at an audit or presentation mockup. Report actual code changes and blockers. Do not deploy or run remote migrations. If external email delivery is required and no provider secrets are present, implement a secure interface and local test transport, clearly identify the missing production configuration, and do not claim password reset/email verification is live. Continue Phase C after core auth passes, preserving strict business boundaries.
