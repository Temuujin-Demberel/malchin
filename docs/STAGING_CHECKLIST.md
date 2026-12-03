# Staging end-to-end acceptance record

**Deferred by the owner:** no separate staging environment is needed for the current pre-launch. Use the existing deployment and online test sequence in [PRELAUNCH.md](PRELAUNCH.md). This checklist remains an optional future reference.

Status: **not executed remotely**. Separate D1 UUID, staging hostname attachment, Access policy, mail provider domains/secrets and explicit deployment approval are still required. Use `staging.malchin.store` only after approval. Local automated evidence is in [VERIFICATION.md](VERIFICATION.md); deployment/bootstrap commands are in [LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md).

Record: release SHA, Worker version, staging D1 UUID, migrations, date/time, tester, browser/device, provider delivery receipt IDs (no tokens or addresses), result and incident reference. Use consenting controlled inboxes and synthetic order contacts. Never import live customer/password data into staging.

## Environment and migration gates

- [ ] Actual staging D1 UUID differs from production; correct Cloudflare account, Worker name, assets and DB binding checked in dashboard. No production binding is inherited.
- [ ] Access denies unapproved visitors; TLS certificate and exact `AUTH_ORIGIN` match the hostname. Alternate workers.dev/preview hosts disabled. Local auth/mail flags absent. Secret names checked without exposing values.
- [ ] Migrations 0001–0007 applied in sequence to clean staging; foreign-key check empty, quick_check `ok`, marketplace preflight anomaly counts zero. A separate sanitized existing-data upgrade rehearsal preserves original records and applied-migration history.
- [ ] Confirm `_headers` applies to static HTML/assets and Worker headers apply to API. Verify no-referrer, nosniff, anti-framing and no-store private responses. [Cloudflare static-header behavior](https://developers.cloudflare.com/workers/static-assets/headers/).

## Authentication and email

- [ ] Register a new customer; refresh and verify the session/account persists. Duplicate email fails without creating another account. Public role injection fails. No password/hash/token is returned in account JSON.
- [ ] Request real verification email; check Resend acceptance AND actual inbox arrival, including spam. Inspect aligned SPF/DKIM/DMARC. Link origin must be staging; tracking rewriting disabled. Client removes the fragment token from history; submission verifies once and logs out existing sessions. Reuse, wrong purpose and expired token fail.
- [ ] Login again. Cookie is `__Host-malchin`, Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. A production cookie cannot authenticate staging. Logout invalidates the copied old cookie; expiry is enforced server-side.
- [ ] Request reset for existing and nonexistent inboxes; public success wording is generic. Existing inbox receives the correct staging reset URL. Set a new password; all prior sessions fail, old password fails, new password succeeds, replay fails. Race an old-password login with reset and verify no post-reset session from stale credentials survives.
- [ ] With a deliberately invalid **staging-only** provider configuration, sending returns unavailable and leaves no usable token; restore the key securely. No local testDelivery field is returned. Provider acceptance is never treated as proof of inbox delivery.
- [ ] Missing/wrong Origin and cross-site Fetch Metadata mutations return 403; cross-origin credentialed reads are not granted CORS access. Non-JSON/oversized bodies fail. Invalid IDs, fields and prices fail.
- [ ] Controlled low-volume test reaches per-email 429 after eight attempts in a 15-minute window; observe Retry-After. Coordinate IP tests to avoid locking out other testers. Review distributed-abuse controls and measured hash CPU/memory/errors under agreed staging load; do not disable application limits for a test.

## Seller and administrator

- [ ] Unverified account cannot onboard or order. Verified account's application persists as pending; cannot publish a listing yet.
- [ ] Execute the separately approved initial-admin procedure against staging only. Existing cookie is revoked, new login reports admin, role event recorded. Repeating bootstrap or targeting a second user returns zero changed rows. Ordinary customer gets 403 on admin APIs.
- [ ] Approve one seller and reject another; rejection can be resubmitted. Concurrent/repeated review creates one seller/membership only. Sample sellers remain unowned.
- [ ] Seller creates/edits/archives only their own listings. A second approved seller cannot read private listing details, edit stock or mutate the first seller's orders. Admin moderation removes the listing from public catalog/purchase options, and seller edits cannot bypass it.

## Orders and failure tests

- [ ] Whole price 1,000,001 MNT and delivery fee 15,000 produce total 1,015,001; pickup fee is zero. Half and dairy unit/quantity cases preserve exact integers. Client-supplied totals, fractions and invalid fulfillment are rejected.
- [ ] Request is persisted as pending_confirmation/unpaid; customer/seller dashboards agree. A stranger cannot see contact/address data or cancel it. No payment or courier-booking success is claimed.
- [ ] Race two customers against two half-units: at most one whole order succeeds; no negative stock. Race whole/half, concurrent stock edits, moderation and duplicate submissions. Compare reservation/order counts after every race.
- [ ] Retry the exact same customer/key/payload: one order, same ID and unchanged stock. Same key with changed payload: 409. Drop the response after commit: live form retry returns that order; reload shows the check-history prompt before another request. New browser tabs/devices are separate requests, not globally deduplicated intent.
- [ ] Cancel pending order: stock restored once. Repeat/stale cancellation: 409 with no extra stock. Race confirmation versus cancellation: one state wins. Seller follows confirmed → ready → out_for_delivery → completed for delivery; pickup completes from ready. Completed allocation is consumed and cannot be released.
- [ ] Attempt category change after an order and restocking above cancellation headroom: rejected with original listing/order/stock intact. Completed allocations no longer consume headroom.
- [ ] Inject transaction failures only in disposable staging fixtures under a reviewed test procedure; verify no orphan reservation, stock loss, partial cancellation or unaudited state change. Do not leave failure triggers installed. Local injection evidence already exists in `tests/marketplace.test.js`.
- [ ] Confirm no automatic reservation expiry, payment capture/refund or courier service is implied. Exercise the approved manual unpaid-order review/escalation process.

## Content, devices and operations

- [ ] Homepage/header/footer, product filters, Cyrillic text, saved items, drafts, onboarding, checkout and dashboards work at 320–1440px and keyboard/200% text sizing. Check real iOS Safari and Android in addition to desktop Chromium; local evidence currently covers Windows Edge only.
- [ ] Click all public navigation/footer links; unknown routes and unavailable products recover. Support/privacy/terms/returns content exists and matches approved operations. No unapproved guarantee or fake contact link.
- [ ] Samples and representative images are clearly identified or excluded by the approved content decision. Decide whether publicly serving `components.html` is acceptable. Planned animations remain unimplemented unless separately delivered.
- [ ] Monitor errors, rate limits, provider delivery and D1 integrity during a controlled pilot; verify an on-call operator can revoke access, moderate listings and resolve abandoned orders without deleting transaction history.
- [ ] Record cleanup: cancel remaining test requests, archive test listings, verify stock/integrity, retain necessary audit evidence. Do not delete production data or run local seed-restoration tests remotely.
- [ ] Release owner signs staging acceptance and every production business/security gate. Staging success alone is not approval to deploy or merge production.
