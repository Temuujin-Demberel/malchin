# Controlled pre-launch on the existing malchin.store deployment

**December 6 update:** the reviewed account code now also requires additive migration **0009** for separate surname/given-name fields. Apply pending migrations through 0009 when following the approved release procedure; the 0008 references below describe the preceding phone-auth release. No remote migration was performed.

**December 5 account update:** new accounts use phone/password and SMS, with customer/seller choice and onboarding inside `#/account`. [PHONE_AUTH.md](PHONE_AUTH.md) adds migration 0008, SMS configuration, compatibility limits and real carrier-delivery acceptance. The live deployment/Git/database evidence below is from **December 3**, not a fresh inspection. Recheck it before any approved release.

Current release path, updated **3 December 2026**: use the existing Worker and D1 at `malchin.store`, restrict access to invited testers, deploy the reviewed marketplace implementation after approval, and test it online. **A separate staging Worker/database/domain is not required.** The owner confirms the site is deployed but not officially launched and has no active customers.

No push, merge, remote migration, administrator grant, DNS/Access/secret change or deployment was performed during this inspection. Remote activity was limited to metadata/public GETs, SELECT/integrity queries and a requested database export. The export can briefly pause queries; it did not change business data. All upgrade/restore work ran locally.

## What is actually online

Inspected at approximately 14:48–14:59 Asia/Seoul on 3 December 2026.

| Item | Actual evidence |
| --- | --- |
| Worker / hostname | `malchin-website`; Cloudflare confirms existing Custom Domain `malchin.store`, production environment, active zone. No new website DNS record is needed. |
| Serving deployment | `6d17967b-b1a3-4492-b95a-5aedfe022ea1`, created **19 November 2026, 15:28:15 Asia/Seoul**. |
| Serving version | **`13bba85a-e0eb-4eaa-a643-a7d6f4b5b863`, version number 6, 100% of traffic**, confirmed by `wrangler deployments status --json`. |
| Source identification | Remote GitHub `main` is `debdc313ba0331f34f6ac055aac0cf37d1bff346`. An isolated build of that commit produced four JS/CSS bundles byte-identical to the live homepage assets, including `main-V7mKyQXj.js`; HTML matches after removing carriage returns. The Worker version has no Git SHA annotation, so its exact backend source SHA cannot be independently proved from version metadata. Its public behavior matches the old catalog implementation. |
| Current checkout | `codex/marketplace-implementation`, started this inspection at `8addeb1`, seven commits ahead of remote main at that point. Local `main` itself is older (`f9f31d1`); do not deploy it accidentally. Only pre-existing untracked file was `MALCHIN_CODEX_IMPLEMENTATION_BRIEF.md`, preserved. |
| Binding | The live version **and** live Worker settings bind `DB` to `malchin-catalog`, UUID **`2ea0a748-e7a4-482b-856b-6ee08ea56ad6`**, matching `wrangler.jsonc`. `ASSETS` is also present. Compatibility date is `2026-11-18`. |
| D1 state | Only **0001_catalog.sql** applied, at `2026-11-19 05:50:43` UTC. Four products and four sellers. All four products are published samples. No users, sessions, applications, memberships, variants, reservations or orders tables yet. Cloudflare's internal `_cf_KV` table is not application data. |
| D1 integrity | Remote quick_check `ok`; foreign-key check empty. Every inspection query reported **0 rows written**, `changed_db:false`. Metadata showed about 45.1 kB, APAC, no read replication, and zero writes in the preceding 24 hours at inspection. |
| Public API | Homepage 200; `/api/products?limit=4` returns four samples; **`/api/auth/me` returns 404**. Real registration/login/onboarding/orders are not deployed. No live auth mutation was attempted. |
| Email configuration | Live bindings contain only ASSETS and DB. `AUTH_ORIGIN`, `MAIL_FROM` and `RESEND_API_KEY` are absent; `wrangler secret list` returns `[]`. No local auth/mail-test flag is deployed. |
| Public mail DNS | Default Resend names at `resend._domainkey.malchin.store`, `send.malchin.store`, `resend._domainkey.auth.malchin.store`, `send.auth.malchin.store`, plus `_dmarc.auth.malchin.store`, returned ENOTFOUND through the resolver used. This does not rule out another provider, selector or sender domain. No Resend account was inspected. |
| Access exposure | `malchin.store/` and **`malchin-website.malchin-js.workers.dev/`** both return public 200 without an Access redirect. Worker settings show workers.dev and previews enabled. The site is not currently protected as an invited-only application. |
| Inspection limits | Cloudflare returned **403** for Access application listings, DNS record API and Workers Builds trigger metadata. Existing OAuth scopes allowed Worker/D1/zone metadata but not these inspections. Public DNS and live-host checks still worked. The owner must review Access policy and GitHub build settings in the dashboard; no policy/pipeline state was invented. |

The GitHub connector could not access this repository, so remote `main` was checked with read-only `git ls-remote`. No branch was fetched, reset, pushed or merged. The script/deployment configuration inspection confirms that both current main and the working branch contain `deploy:worker = npm run db:migrate:remote && wrangler deploy`. **Do not use that implicit-migration shortcut for this pre-launch release.** Ordinary `npm run build` and `deploy:check` do not run remote migrations.

## Backup and actual-data migration rehearsal

Created local, Git-ignored backup:

```text
.wrangler/prelaunch/malchin-catalog-20261203-145100.sql
Size: 4,585 bytes
SHA-256: 3faf8ebfd0c0db1647bdfbb35222e72c5e268f2a90fbbe6d8affb604ea4ef74c
Recovery bookmark: 0000001b-00000000-00005136-a17db140b5b0d461cc0c1eaa272057e3
```

Its current contents are the inspected catalog/migration data, not customer credentials (those tables do not exist online). Keep it private and outside Git. The signed export download URL is temporary and must not be copied into documentation/chat or retained in shared logs. Preserve an additional operator-controlled secure copy before release; Git-ignore is not encryption or an independent backup.

`scripts/verify-prelaunch-backup.js` restored this actual export into an in-memory SQLite database, applied 0002–0007, and compared **every existing product/seller field** with the original rows. All four products and four sellers were preserved exactly; integrity passed, no foreign-key violations, and no accounts/orders were invented. Its checksum/report is beside the SQL file as `.verification.json`. It refuses backups outside `.wrangler/prelaunch` or a baseline other than the inspected 0001-only database.

The same export was also restored into **local Wrangler D1** at `.wrangler/prelaunch/restore-test`; Wrangler correctly saw 0001 as already applied, applied only 0002–0007 locally, and passed `scripts/preflight-marketplace.sql` with all eight anomaly/guard counts zero. This is a rehearsal against the actual online snapshot, not only seeded fixtures. Re-export/recheck immediately before the approved release if live data changes or the release is delayed.

| Pending migration | Review result |
| --- | --- |
| 0002_auth | Adds accounts, hashed sessions/email tokens, rate limits, audit events, seller applications and memberships. No default admin or adoption of sample sellers. |
| 0003_marketplace | Adds product stock/version/fulfillment fields with safe defaults, variants/reservations and immutable unpaid orders. Existing legacy values remain intact; old products get zero stock and no fabricated variants. |
| 0004_auth_maintenance | Adds cleanup/audit indexes only. |
| 0005_order_write_guards | Adds a transactional guard so an uncreated order cannot consume inventory. |
| 0006_inventory_lifecycle | Adds consumed-allocation state and cancellation/category/terminal-state guards. Completed allocations backfilled when present; this live snapshot has none. |
| 0007_role_session_revocation | Adds atomic role-change session/token revocation and an audit event; grants nobody privileges by itself. |

No migration file was modified. The previous security/code audit remains in [LAUNCH_AUDIT.md](LAUNCH_AUDIT.md); its earlier statement that production was uninspected is superseded by this report.

## Invited-only access without another environment

**Recommended:** after explicit approval, protect **this Worker**, all traffic, using Cloudflare Access. This covers its Custom Domain, workers.dev hostname, preview URLs, static assets and API. It needs no extra Worker, database, tunnel or website DNS change. Set an Allow policy for exact invited email addresses, deny everyone else, and use email one-time PIN or an existing identity provider. Access authentication is separate from the application's account/email-verification/session flow. [Cloudflare Worker-level Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).

Owner/operator procedure:

1. Confirm the invited email list (pending) and keep the owner included. Enable Zero Trust only if not already enabled. In Workers & Pages → `malchin-website` → Access, select protection for **All traffic**, not previews only.
2. In Zero Trust Access policies, restrict the application to the exact tester emails. Do not use Everyone, a broad email-domain allow rule, Bypass, or automatically give testers Cloudflare account access. Suggested test session duration: 8 hours. Check for more-specific hostname/path policies that could override the Worker policy. [Access policy semantics](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/).
3. In a fresh browser with no Access cookie, verify `/`, a JS asset, `/api/products` and `/api/auth/me` do **not** return application content on the custom domain, workers.dev URL and enabled previews. Then confirm an invited identity gets through and an uninvited identity is rejected. `#/admin` is a browser fragment, not an edge-control path.
4. Verify a real email verification/reset link still reaches the correct account form after the Access login. Hash-fragment preservation through the login redirect must be tested; never bypass auth endpoints to fix a redirect issue. Access's PIN delivery is not proof that Resend/app email is configured.
5. Keep the gate in place throughout deployment, bootstrap and online tests. Remove it only as a separately approved official-launch action after critical gates pass.

The current token cannot list/manage Access applications (403); the authorized dashboard operator must inspect/apply this policy or provide an appropriately scoped authorized connection. No Access change has been made. If Worker-level Access is unavailable in that dashboard, use hostname-based Access covering all exposed hosts, and disable unprotected workers.dev/preview access as an explicitly approved setting change. A hidden link, robots.txt, Basic Auth in frontend JavaScript or a shared test password is not an invitation boundary.

## Email, admin and security requirements

- Use `AUTH_ORIGIN=https://malchin.store` exactly, a **verified** `MAIL_FROM`, and the Worker secret `RESEND_API_KEY`. No JWT/admin password/bootstrap secret is needed. The existing code supports Resend; do not introduce another mail stack just for this test.
- Reuse an existing verified Resend sender if the owner has one. Otherwise approve one sender/domain and its required mail DNS records. The existing proposal is `Malchin <accounts@auth.malchin.store>`; it is **not verified** and must not be treated as ready. The exact DKIM public key and regional return-path MX value must come from Resend. SPF/DKIM/DMARC details are in [LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md#dns-and-resend-setup). No website-domain change or separate staging email domain is needed.
- Configure a sending-only API key restricted to that domain, disable link/open tracking for auth mail, check quota/recipient restrictions, and enter the key using Wrangler's secret prompt. Do not paste keys in chat or store them in generated configuration. Never enable `LOCAL_AUTH` or `LOCAL_EMAIL_TEST` online.
- After deployment, the approved operator signs up and verifies their own real inbox. Prepare the UUID-only initial-admin SQL; review the target database/identity and get explicit bootstrap approval. It requires 0007, a verified customer and no existing admin, then atomically revokes old sessions/tokens and audits the grant. No credentials are hardcoded. Login again after promotion.
- Existing local security tests cover hashed opaque cookies, expiry/revocation, reset/login race, origin/CSRF enforcement, nonpermissive CORS, rate limits, roles and seller ownership. These checks **do not exist on the live old version** yet. Repeat the relevant online tests after release.
- Live settings report usage model `standard` without an explicit CPU limit. This does not prove the billing plan or scrypt CPU/memory budget. Test real registration/login/reset under a small agreed load and inspect Worker CPU/errors before expanding invitations; do not weaken password hashing to fit an unverified limit.

## Exact release procedure — approval required for remote writes

Run from the application directory. Execute commands individually and stop on any nonzero exit code; Windows PowerShell does not automatically stop after every native-command failure. Do not push/merge main or change the connected build pipeline during this controlled manual release. The pipeline's actual dashboard commands remain unverified due to 403.

### A. Local preparation and read-only recheck

```powershell
$env:WRANGLER_LOG_PATH="$PWD/.wrangler/logs"
$env:WRANGLER_REGISTRY_PATH="$PWD/.wrangler/registry"
$env:WRANGLER_SEND_METRICS='false'
git status --short
git rev-parse HEAD
npm test
npm run build
node scripts/verify-prelaunch-backup.js .wrangler/prelaunch/malchin-catalog-20261203-145100.sql
node scripts/release-config.js prepare production
node scripts/release-config.js check production
npx wrangler deploy --dry-run --config .wrangler/release/production.json
npx wrangler deployments status --json
npx wrangler d1 migrations list malchin-catalog --remote
```

Here `production` means the **existing Cloudflare resource**, not permission to officially launch it. The generated config keeps the verified Worker/DB/ASSETS, compatibility date and existing `malchin.store` Custom Domain, sets the exact origin/proposed sender, and disables workers.dev/preview URLs. Those two alternate-host changes are part of the reviewed deployment; do not execute them beforehand. The existing apex route is retained, not replaced. If the owner chooses a different sender, update the generator's expected `MAIL_FROM`, its validation and local tests before generating the final reviewed configuration. Do not bypass its strict checker by hand-editing JSON.

Refresh the private export/bookmark immediately before release if needed using `wrangler d1 export ... --remote --output <unique-private-file.sql>` and `wrangler d1 time-travel info ...`; keep signed export URLs out of shared output. Verify the new file with the local helper. Do not apply migrations until the access gate, backup and exact release SHA/config are approved.

### B. Approved SMS configuration, migrations and deployment

Prerequisites: invited-only gate verified; SMS provider/sender configured as described in [PHONE_AUTH.md](PHONE_AUTH.md); fresh backup verified; owner explicitly approves pending migrations through 0008, secret updates and this Worker deployment. A secret update can create a Worker deployment/version, so it is included in the approval and must happen behind the gate. New accounts do not need email DNS or an email provider.

```powershell
node scripts/release-config.js check production
npx wrangler secret put SMS_CODE_SECRET --config .wrangler/release/production.json
npx wrangler secret put TWILIO_ACCOUNT_SID --config .wrangler/release/production.json
npx wrangler secret put TWILIO_AUTH_TOKEN --config .wrangler/release/production.json
npx wrangler secret put TWILIO_MESSAGING_SERVICE_SID --config .wrangler/release/production.json
npx wrangler d1 migrations apply malchin-catalog --remote --config .wrangler/release/production.json
npx wrangler d1 execute malchin-catalog --remote --config .wrangler/release/production.json --file scripts/preflight-marketplace.sql
npx wrangler deploy --config .wrangler/release/production.json --message "Reviewed prelaunch release <approved-git-sha>"
npx wrangler deployments status --json --config .wrangler/release/production.json
npx wrangler secret list --config .wrangler/release/production.json
```

Replace the message placeholder with the approved commit SHA before executing. Do not use `npm run deploy` or `npm run deploy:worker`: their migration side effect prevents separate review. Do not run `0001_catalog.sql` manually, re-seed, reset D1 or import the backup into the live database as part of normal deployment. With the gate still closed, check migration ledger 0001–0008, zero anomalies, expected API behavior and absence of local test-SMS/test-mail fields. Retained legacy email accounts additionally need their separately approved mail configuration.

### C. Approved initial administrator

The operator registers/verifies through the application, supplies their account UUID (never their password), and the authorized database operator checks UUID/phone/verification privately. Then:

```powershell
$operatorUserId=Read-Host 'Approved verified operator UUID'
node scripts/prepare-admin-bootstrap.js $operatorUserId
```

Review `.wrangler/release/initial-admin.sql`, obtain approval for that exact account/database, then:

```powershell
node scripts/release-config.js check production
npx wrangler d1 execute malchin-catalog --remote --config .wrangler/release/production.json --file .wrangler/release/initial-admin.sql
```

Require exactly one returned row. Zero means refusal; investigate instead of changing the guard. Confirm the old session no longer works, log in again, verify admin role and audit event. Use `grant-admin-local.js` only for disposable local tests.

## Online test sequence on malchin.store

Obtain approval for controlled online test-account/listing/order writes with a named tester list. Existing local browser suites must **not** be retargeted remotely: some mutate seed rows or bootstrap local accounts. Use real controlled inboxes and synthetic order contacts; no real payments, deliveries or customer inventory during this trial. Record test account/listing/order IDs privately so cleanup touches only this trial.

| Step | Required result |
| --- | --- |
| 1. Gate | Uninvited browser cannot obtain HTML, assets or API; invited browser can. Check alternate hosts/previews are disabled or protected. |
| 2. Account/SMS | Register customer and seller without email; receive real SMS, verify once and log in again. Seller location stays inside the account flow. Secure/HttpOnly/SameSite host-only cookie. Wrong, expired, replayed and wrong-purpose codes fail; resend cooldown works. |
| 3. Reset/revocation | Use two sessions; receive real reset SMS; change password; old sessions/password fail and new password succeeds. Logout invalidates its old cookie. Missing/wrong Origin mutations are rejected. |
| 4. Approval/ownership | Create seller applications with two controlled accounts; pending cannot publish; approved seller can. A second seller/customer cannot edit/read private listings or mutate another seller's orders. Ordinary user cannot administer. |
| 5. Pricing/order | Create a clearly named TEST listing with 2 half-units, whole 1,000,001 MNT, half 550,001 MNT, delivery 15,000 MNT. Whole delivery total 1,015,001; pickup fee zero. Request persists as unpaid/pending, no payment success. Samples remain non-orderable. |
| 6. Concurrency/retry | Two customers compete for the same 2 half-units: no oversell. Same customer/key/payload retry returns one order/ID; changed payload with same key fails. Deliberately lose a post-commit response, retry the same form, and check the reload/history safeguard. |
| 7. Cancellation/fulfillment | Cancel pending: restore stock once. Duplicate/stale cancel does not add stock. Seller follows permitted lifecycle; customer cannot confirm/dispatch. Completed allocation cannot be returned. Category changes after orders and excessive restocks are rejected. |
| 8. Moderation/UI | Admin blocks a listing; public listing/order options disappear and seller cannot override it. Check navigation, mobile layout, saved items/local drafts, errors, unknown routes and all footer links. Confirm all statuses describe unpaid requests/manual fulfillment. |
| 9. Runtime | Observe actual Worker CPU/latency, 5xx and scrypt behavior with a small agreed concurrency. Verify application 429/Retry-After safely without exhausting all testers' shared IP allowance. Do not log passwords, cookies, mail tokens or contact bodies. |
| 10. Cleanup | Cancel remaining trial reservations, archive only recorded test listings, retain audit/order evidence and verify zero stock anomalies. Remove trial admin grants only through an approved reviewed action. Keep the Access gate until the official-launch decision. |

The automated offline equivalents already cover these flows; the purpose here is to prove hosted origin/cookie/Access/provider/CPU behavior on the same deployment. No online mutation or mail delivery test has been run yet.

## Recovery and launch gates

If a migration fails, stop before deployment, keep Access enabled, inspect the ledger and fix forward with a new reviewed migration. If the new Worker fails, keep testers out and use a reviewed compatible recovery version. The recorded old Worker is catalog-only; restoring it may temporarily remove new workflows and must be coordinated with the database. A Worker rollback does not roll back D1.

The recorded bookmark/export can restore the baseline **only under separate explicit restore approval**. After test writes begin, restoring that baseline loses those new accounts/orders; export/reconcile first. Because the owner reports no active customers, the controlled trial is simpler, but that is not permission to discard unknown data or erase the database.

**Before inviting testers:** exact invite list and Access gate; verified SMS provider/sender/secrets; approved pending migrations through 0008 and deployment; successful real phone-auth/recovery and initial-admin checks. API permission gaps for Access/build configuration require an operator dashboard check, not another environment.

**Before official public launch:** online test matrix passes; adequate Worker CPU/budget and basic error/mail monitoring; real seller identities/listings/stock/prices reviewed; samples/representative photos and public component-lab visibility decided; approved support, privacy, terms, cancellation/delivery/refund information; named operator and backup/recovery procedure. Approve the **unpaid order-request model** explicitly: the app has no payment capture, refund transaction, courier booking or automatic reservation expiry. Those integrations are not prerequisites for an expressly approved manual request pilot, but they must not be advertised as working. Review stale requests manually during the pilot.

Optional later work: separate staging, automatic reservation expiry, broader search beyond 2,000 products, photo uploads, payment/courier integrations and planned animations. Do not create extra infrastructure solely to begin this invited test. The final action to open Access to the public is a separate owner go/no-go decision.
