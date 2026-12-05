# МАЛЧИН launch runbook

**December 5 account update:** new signup is phone-only. Follow [PHONE_AUTH.md](PHONE_AUTH.md) for SMS secrets/provider setup, migration 0008, verified-phone administrator bootstrap and online checks. Email configuration below applies only to retained legacy email accounts; new customer/seller signup does not require it. Earlier live inspection results are historical.

**Current direction:** use the existing `malchin.store` Worker/D1 for an invited pre-launch test. Follow [PRELAUNCH.md](PRELAUNCH.md), which includes the live inspection, actual backup/restore evidence and exact same-deployment procedure. Separate staging below is deferred/optional, not a launch prerequisite.

The original audit did not execute remote commands. The later read-only inspection and requested database export are recorded in PRELAUNCH.md. Creating a database, configuring DNS/Access/secrets, applying remote migrations, bootstrapping an administrator, deploying, pushing or merging to deployment-connected `main` still requires the owner's explicit approval for those actions. The commands below are a reviewable procedure, not authorization. Run from `malchin-figma-code/` with the application lockfile and Node >=22.

Run commands individually, check each exit code and stop on any error. Do not paste an entire remote-command block into Windows PowerShell: by default it can continue after a native command fails. A failed configuration check never authorizes the next command.

## Required configuration

| Setting | Production | Proposed staging | Where it belongs |
| --- | --- | --- | --- |
| Worker | `malchin-website` | `malchin-website-staging` | Generated Wrangler configuration |
| Domain/origin | `https://malchin.store` | `https://staging.malchin.store` | `AUTH_ORIGIN` variable, exact HTTPS origin, no slash/path |
| D1 name / binding | `malchin-catalog` / `DB` | `malchin-catalog-staging` / `DB` | Explicit independent binding |
| D1 UUID | Existing config: `2ea0a748-e7a4-482b-856b-6ee08ea56ad6`; verify actual account/resource | **Missing: must be provisioned and recorded** | Staging generator rejects production's UUID |
| Sender | `Malchin <accounts@auth.malchin.store>` | `Malchin <accounts@staging-auth.malchin.store>` | Proposed `MAIL_FROM` variable; must match the verified Resend domain |
| Mail API key | Separate production sending key | Separate staging sending key | Cloudflare Worker secret **`RESEND_API_KEY`**; restrict each to its sender domain |
| Static files | `dist/`, binding `ASSETS` | Independent Worker asset upload | Built with Vite; same-origin `/api` |
| Test flags | **Absent** | **Absent** | Never set `LOCAL_AUTH` or `LOCAL_EMAIL_TEST` remotely |
| Alternate hosts | `workers_dev: false`, `preview_urls: false` | Same | One explicit custom-domain route per environment |

No JWT secret, admin password, session-signing secret, SMTP password or Cloudflare Email Routing binding is required by this implementation. It stores opaque session digests in D1 and calls Resend HTTPS. `MAILER` is a test/injected adapter, not a configured production service. Deployment tooling needs an authorized Cloudflare login or `CLOUDFLARE_API_TOKEN` plus the correct `CLOUDFLARE_ACCOUNT_ID`; these are operator/CI credentials, not Worker runtime variables. Scope deployment permissions to the intended account/resources and arrange separately approved zone access for DNS/custom domains. Do not write secrets to JSON, Git, command arguments, screenshots or build logs.

The generator preserves the original `wrangler.jsonc`; generated files go to ignored `.wrangler/release/`. Paths are absolute for this checkout. Regenerate after moving the repository. The strict checker rejects changed names/routes/origins, local flags, unexpected bindings and configuration keys. It checks local intent, not remote ownership or actual secret values. Direct Wrangler commands can bypass it: the approved release procedure must run it immediately before each write.

## DNS and Resend setup

1. Verify ownership and an active Cloudflare zone for `malchin.store`, including existing hosting/DNS records before changing routes. Confirm the production hostname with the owner; staging and sender subdomains remain proposals. Do not change registrar nameservers or replace current website records as part of a routine test.
2. Add `auth.malchin.store` and `staging-auth.malchin.store` separately in Resend, choose the sending region and leave receiving disabled unless an inbox is explicitly wanted. Use separate sending-only API keys restricted to each verified domain. Disable open/click tracking for authentication mail. Confirm provider account approval, recipient restrictions, quotas and alerts.
3. With Resend's default `send` return-path and `resend` DKIM selector, the expected records in the **malchin.store zone** are below. Copy exact names/content from each domain's Resend dashboard. If a custom return-path/selector is chosen, use the corresponding dashboard names. Provider-generated values cannot be determined from this repository. [Resend's Cloudflare DNS instructions](https://resend.com/docs/guides/dns/cloudflare).

| Type | Production zone-relative name | Staging zone-relative name | Content / priority |
| --- | --- | --- | --- |
| TXT DKIM | `resend._domainkey.auth` | `resend._domainkey.staging-auth` | Exact distinct public DKIM key from each Resend domain; **not yet available** |
| TXT SPF | `send.auth` | `send.staging-auth` | Dashboard SPF value (normally `v=spf1 include:amazonses.com ~all`); one SPF record at each name |
| MX return path | `send.auth` | `send.staging-auth` | Exact dashboard regional feedback SMTP hostname, priority normally 10; **region/hostname not yet selected** |
| TXT DMARC | `_dmarc.auth` | `_dmarc.staging-auth` | Owner-approved policy; start with monitoring only if appropriate, e.g. `v=DMARC1; p=none`, then review alignment/reports before enforcement. Add `rua` only for an actually controlled reporting mailbox. |

Use Auto TTL and DNS-only mail records. Do not replace the apex's inbound MX records or add a second SPF policy at an existing name. Sender verification does not create a support inbox; provide a real monitored support channel separately. Verify each Resend domain is ready, then check inbox headers for aligned DKIM/SPF/DMARC and delivery to real controlled accounts.

4. The proposed Wrangler custom-domain routes are `malchin.store` and `staging.malchin.store`, each with `custom_domain: true`. Cloudflare creates the website DNS record and certificate when the approved domain attachment occurs; there is no fabricated A-record IP to enter. Existing conflicting CNAME/hosting records must be reviewed before attachment. `www.malchin.store` is not configured: either add a separately approved canonical redirect or explicitly omit it. [Cloudflare Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).
5. Protect the entire staging hostname with Cloudflare Access before allowing testers in; use test accounts and synthetic contacts only. Access does not replace app authentication. Stage and production share no D1 state, cookies or mail key. Prevent indexing through the chosen staging access policy; robots directives alone are not access control.

## Local preparation — safe to run without a release

```powershell
npm ci --cache .npm-cache
$env:WRANGLER_LOG_PATH="$PWD/.wrangler/logs"
$env:WRANGLER_REGISTRY_PATH="$PWD/.wrangler/registry"
npm test
npm run build
node scripts/release-config.js prepare production
node scripts/release-config.js check production
npx wrangler deploy --dry-run --config .wrangler/release/production.json --outdir .wrangler/release/dry-run
```

Run the local browser suites from [IMPLEMENTATION.md](IMPLEMENTATION.md) on an isolated local D1 database with all migrations. These suites intentionally refuse remote auth/marketplace mutation targets. Do not point seed-mutating tests at staging or production. The remote staging checklist uses controlled accounts and reviewed API requests instead.

## Approved staging creation and deployment — not executed

Approve the resource creation, hostname/Access/DNS changes, mail secret, staging migrations and staging deployment together or as separate gates. Confirm the authenticated Cloudflare account before creation. This creates **only the separate staging database**, not a replacement production database:

```powershell
npx wrangler whoami
npx wrangler d1 create malchin-catalog-staging --update-config=false
$stagingDatabaseId=Read-Host 'Actual staging D1 UUID returned by Cloudflare'
node scripts/release-config.js prepare staging $stagingDatabaseId
node scripts/release-config.js check staging
npm run build
npx wrangler deploy --dry-run --config .wrangler/release/staging.json
npx wrangler d1 migrations list malchin-catalog-staging --remote --config .wrangler/release/staging.json
```

Review the exact generated config and verify the database ID in Cloudflare. Configure the approved staging Access policy before serving the application. After that review/approval:

```powershell
node scripts/release-config.js check staging
npx wrangler d1 migrations apply malchin-catalog-staging --remote --config .wrangler/release/staging.json
npx wrangler deploy --config .wrangler/release/staging.json
npx wrangler secret put RESEND_API_KEY --config .wrangler/release/staging.json
```

Enter the staging key only at Wrangler's hidden prompt. A secret update is a remote Worker mutation and may create a deployment/version; it is part of this approval. Initial deployment is kept behind Access while mail is unconfigured. Inspect secret **names**, configuration and bindings without printing values:

```powershell
npx wrangler secret list --config .wrangler/release/staging.json
npx wrangler d1 execute malchin-catalog-staging --remote --config .wrangler/release/staging.json --file scripts/preflight-marketplace.sql
```

Complete [STAGING_CHECKLIST.md](STAGING_CHECKLIST.md), record version/database UUID, release SHA and inbox evidence without tokens/PII. Separately rehearse the actual production upgrade using an approved sanitized snapshot; an empty staging database alone does not prove production compatibility. A staging deployment does not authorize a production deployment.

## Initial administrator — separate controlled approval

1. The designated operator registers normally and verifies a real email on the **intended environment**. Use a unique password managed by the operator; enable MFA on their email and Cloudflare accounts. Do not communicate the password to an agent. Record the approved operator identity and account UUID from `/api/auth/me`.
2. An authorized database operator privately checks that exact UUID's email/verification/role against the approved identity and verifies there are zero existing administrators. Do not select or export password hashes/session tokens. Check migration 0007 is applied. This procedure is for the first administrator only, not recurring privilege grants.
3. Generate the reviewable SQL locally:

```powershell
$operatorUserId=Read-Host 'Approved verified operator account UUID'
node scripts/prepare-admin-bootstrap.js $operatorUserId
```

4. Review `.wrangler/release/initial-admin.sql` and the target database. It cannot create accounts, accepts only a UUID, requires an already verified customer and atomically refuses when an admin already exists. Obtain explicit approval for this exact role change. For **staging**:

```powershell
node scripts/release-config.js check staging
npx wrangler d1 execute malchin-catalog-staging --remote --config .wrangler/release/staging.json --file .wrangler/release/initial-admin.sql
```

For an independently approved **production** bootstrap, use the production config and database instead:

```powershell
node scripts/release-config.js check production
npx wrangler d1 execute malchin-catalog --remote --config .wrangler/release/production.json --file .wrangler/release/initial-admin.sql
```

Require exactly one returned account row; zero is a refusal, not success. Migration 0007 revokes existing sessions/email tokens and records the role event in the same transaction. Sign in again; confirm the old cookie is unauthorized, `/api/auth/me` reports admin, a normal customer receives 403 for admin operations, and the audit event exists. Record the external Cloudflare operator, reason, environment and approval alongside the event. Never bypass this by shipping an admin password, public bootstrap URL or permanent bootstrap secret. The old `grant-admin-local.js` remains a disposable-local-test helper only.

Emergency demotion or replacement requires a separately reviewed UUID-specific privileged action; the role-change trigger revokes access. If there is already an administrator, investigate rather than weakening the initial-bootstrap guard. Ensure a second authorized Cloudflare operator can recover access without a shared application password.

## Production go/no-go checklist

- [ ] Reviewed release SHA and logical commits; intended working tree clean except separately acknowledged user files. No secret/test credential in tracked files. Record deployed version before changing anything.
- [ ] Staging acceptance signed off, including real inbox verification/reset, cookies, owner isolation, races, failed writes and measured scrypt load on the actual Workers plan. Approve rate limits, CPU/memory headroom and incident thresholds.
- [ ] Confirm production account, zone, current route, `DB` UUID and migration ledger. Compare actual schema with 0001–0007. Run legacy preflight; run marketplace preflight if 0002–0005 are already installed. All anomaly counts zero; foreign-key check empty and quick_check `ok`.
- [ ] Rehearse on sanitized representative data; record row counts/values before and after. 0001–0005 remain unchanged. Review new 0006/0007. No automatic seed ownership, invented variants or destructive migration.
- [ ] Secure export and usable Time Travel bookmark captured; restore procedure rehearsed; name the recovery operator and permitted recovery-point objective. Backups contain private data and credential hashes: restricted encrypted storage, never Git or public staging.
- [ ] `AUTH_ORIGIN`, verified `MAIL_FROM`, separate `RESEND_API_KEY`, custom domains/TLS and canonical-host decision approved. No local mail/auth flags. SPF/DKIM/DMARC and delivery proven. Existing Cloudflare/GitHub automatic deployment settings reviewed; merging `main` must not unexpectedly run the old implicit-migration script.
- [ ] Operator bootstrap identity approved, on-call contact chosen, seller review process assigned, real listings/prices/stock checked, sample visibility and representative images explicitly accepted or corrected.
- [ ] Owner signs off [business decisions](LAUNCH_AUDIT.md#business-decisions-requiring-an-owner). Approved support/privacy/terms/cancellation/refund/delivery content implemented and reviewed before public access. Decide whether component lab and planned animations belong in the release scope.
- [ ] Monitoring and response owner established for 5xx/401/429, mail failures, D1 errors, stock anomalies, abandoned requests and abuse. Logs exclude credentials, raw mail links and customer contact payloads. Define retention/deletion and manual unpaid-order review.
- [ ] Explicit approval names production migrations, Worker/domain configuration, secret change, bootstrap and deployment. Pushing/merging deployment-connected `main` is a separate deployment-triggering action; none is implied by this checklist.

## Approved production command sequence — not executed

Keep writes and public traffic under an approved maintenance/access gate until smoke checks finish. The application has no built-in maintenance toggle: the authorized operator must establish and verify the edge gate first. Do not enable public registration while mail/bootstrap/policy setup is incomplete.

```powershell
node scripts/release-config.js prepare production
node scripts/release-config.js check production
npx wrangler d1 migrations list malchin-catalog --remote --config .wrangler/release/production.json
npx wrangler d1 execute malchin-catalog --remote --config .wrangler/release/production.json --file scripts/preflight-legacy.sql
New-Item -ItemType Directory -Force .wrangler/release/backups
$releaseBackup=Join-Path '.wrangler/release/backups' ('pre-launch-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.sql')
npx wrangler d1 export malchin-catalog --remote --config .wrangler/release/production.json --output $releaseBackup
npx wrangler d1 time-travel info malchin-catalog --config .wrangler/release/production.json
```

Do not overwrite the only backup on a retry: use a unique release/time filename and record the bookmark privately. Transfer the export to approved encrypted backup storage and test recovery. D1's available Time Travel window depends on the plan; verify it for this database. [Cloudflare Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).

After the explicit production-write approval and successful preflight/backup:

```powershell
npm test
npm run build
node scripts/release-config.js check production
npx wrangler deploy --dry-run --config .wrangler/release/production.json
npx wrangler secret put RESEND_API_KEY --config .wrangler/release/production.json
npx wrangler d1 migrations apply malchin-catalog --remote --config .wrangler/release/production.json
npx wrangler d1 execute malchin-catalog --remote --config .wrangler/release/production.json --file scripts/preflight-marketplace.sql
npx wrangler deploy --config .wrangler/release/production.json
```

Stop at any error; do not deploy code needing unapplied tables/columns. Bootstrap only the approved verified operator, run controlled production smoke tests (real inbox, session revocation, representative test listing/order/cancel, owner isolation, sample refusal), archive the controlled test listing, reconcile stock, and record the deployment/version. Open public access only after the go/no-go owner approves the evidence. Do not use `npm run deploy` or `npm run deploy:worker`: those existing convenience scripts implicitly run production migrations. No CI/pipeline settings were changed in this audit.

## Failure and recovery

- If migration fails, retain the write gate, inspect the actual ledger/schema, and fix forward with a new reviewed migration. Never edit applied migrations, hand-mark them successful, or continue deployment blindly.
- If code fails after migration, keep writes gated and deploy a reviewed compatible recovery version. An older marketplace build omits the new reservation completion behavior and retains the login race; it is not an acceptable automatic rollback target.
- If a database restore is necessary, record the current bookmark, export the current state, identify orders created after the recovery point and obtain explicit restore approval. Restore to the recorded pre-release bookmark using the documented D1 Time Travel procedure, then reconcile affected orders/stock before reopening. A restore can discard valid recent transactions; a Worker rollback does not roll back D1.
- For mail failure, verify sender/key/quota privately, rotate a compromised key through the secret manager, and retry with a new token. Do not enable test delivery on a remote origin as a workaround.
