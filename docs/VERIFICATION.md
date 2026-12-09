# Verification

## Seller photo uploads — 9 December 2026

Completed locally in `malchin-figma-code` on `codex/marketplace-workspace`, preserving Malchin JS and Catalog module ownership. Sellers can select, preview, normalize, upload, retain, replace and remove a listing cover photo. Private R2 reads follow listing visibility; the Worker enforces verified seller access, ownership, origin checks, payload limits and quotas. Migration 0010 adds metadata and attachment/cleanup triggers; migrations 0001–0009 are unchanged.

| Executed check | Actual result |
| --- | --- |
| `npm test` | **56/56 passed**, including five photo groups covering upload validation, authorization, replay, visibility, attachment guards, quotas, failure recovery, concurrent retries, expiry and late writes. |
| `node tests/photos-browser.js`, `BASE_URL=http://127.0.0.1:5173` | **3/3 groups passed** against the local Worker/D1/R2: file validation and preview, lost-upload response recovery, failed listing-save retry, draft privacy, reload persistence, public photo decoding, PNG resize, retired-upload retry, replacement, unpublishing and removal. Overflow checked at 320/390/768/1440px; mobile screenshot inspected. |
| `node tests/photos-storage-local.js`, `D1_TEST_STATE=.wrangler/implementation-test-design` | **Passed**, including the final rerun after restoring the usual local Worker: real scheduled handler and D1/R2 consistency, with four retired R2 objects physically absent. Remote bindings disabled. |
| `node tests/marketplace-browser.js`, same base/state | **6/6 groups passed**, including orders, exact totals, ownership, fulfillment, concurrent allocation, retry, cancellation/restocking and moderation. |
| `npm run test:browser`, same base, seed-only local database | **9/9 groups passed**, including landing comparison, navigation/search/filter/saved/draft regressions and responsive layouts at 320–1440px. No browser errors or HTTP errors; measured search latency 4.3ms. |
| `npm run deploy:check` | **Passed** final build (61 modules), three architecture checks and Wrangler packaging dry run with DB, MEDIA and ASSETS. No deployment or migration. |
| `node scripts/release-config.js prepare production` then `check production` | **Passed** local configuration generation/guard, including the private R2 binding, image route and hourly cleanup trigger. No remote configuration changed. |
| `node scripts/verify-prelaunch-backup.js .wrangler/prelaunch/malchin-catalog-20261203-145100.sql` | **Passed** local rehearsal through migration 0010: preserved four products/four sellers, integrity OK, no foreign-key violations and no accounts/orders created. This verifies the saved snapshot, not current production data. |
| `git diff --check`; diff of migrations 0001–0009 | **Passed**; earlier migrations unchanged. |

Tests resumed after the interruption. The general browser suite initially timed out while waiting for images; a listener check found Vite on 5173 was no longer running. Restarting Vite and rerunning passed all nine groups. Earlier development checks caught the existing product-image path constraint; the final implementation uses `/images/uploads/` without rebuilding the product table. The first storage inspection targeted the wrong emulator directory; using the CLI persistence path's `/v3` child corrected it and the real local consistency check passed.

Photo and marketplace tests used `.wrangler/implementation-test-design`. The general browser suite used the separate four-product `.wrangler/implementation-test-workspace-seed` fixture. Both have migration 0010 applied locally. The Worker was restored to the existing test-account database after regression testing. Tests archive their own created listings and preserve the user's original test listing/accounts. Credentials and generated reports remain ignored.

Evidence: `test-results/photos/report.json`, `test-results/photos/upload-390.png`, `test-results/photos/upload-1440.png`, `test-results/photos/public-photo.png`, `test-results/marketplace/` and `test-results/report.json`. Tests ran in Edge on Windows; other browsers/devices and live R2 are not verified. Backend validation checks JPEG structure and strips metadata; it is not a malware scanner or full pixel decoder. One cover photo per listing is supported; HEIC/video are not. Upload idempotency does not add idempotency to listing creation itself.

No push, merge, remote migration, DNS change or deployment occurred for this implementation. Online use still requires approval for outstanding migrations through 0010 and deployment, followed by live upload/privacy/replacement/cleanup acceptance checks. See [R2.md](R2.md). Earlier sections below describe historical implementation states.

## R2 storage setup — 8 December 2026

Created the user-requested private Cloudflare R2 bucket `malchin-media` with APAC location hint and Standard storage. Cloudflare creation succeeded; a subsequent info request reported APAC, Standard, zero objects and zero bytes. Read-only checks confirmed `r2.dev` access disabled and no custom domains. This was bucket creation only: no deployment, remote object upload, DNS change or D1 migration.

Added local `MEDIA` binding in `wrangler.jsonc`, included it in production release generation/validation, and isolated the optional staging template's bucket name without provisioning staging. `node tests/r2-local.js` **passed** local put/get, metadata, head/size and delete with remote bindings explicitly disabled. `npm test` **51/51 passed**, including release validation rejecting missing/shared/remote-enabled R2 configurations. Production configuration preparation and validation **passed**. `npm run deploy:check` **passed** the build, three architecture checks and Wrangler dry run, which reported `env.MEDIA (malchin-media)` alongside DB and ASSETS. No browser suite was rerun because this change adds no UI or request handlers.

The initial sandboxed bucket-list request could not reach the authentication server; the network-enabled retry succeeded. No login secrets were printed. The live Worker binding and seller image-upload UI/API are not implemented by this setup. [R2.md](R2.md) documents current configuration, inspection/testing commands and the remaining image pipeline work.

## Signed-in marketplace workspace — 8 December 2026

Working directory: `D:/repos/malchin-website-source/malchin-figma-code`; branch `codex/marketplace-workspace`. Node 24.12.0, local Worker on 8787, Vite `http://127.0.0.1:5173`, Microsoft Edge via Playwright. Changes and tests resumed after the usage-limit interruption. No remote migration, push, merge, DNS change or deployment occurred.

| Executed check | Actual result |
| --- | --- |
| `npm test` | **51/51 passed**, including verified seller capability, revocation and protected access; existing auth, ownership, price, concurrency, rollback and migration tests passed. |
| `npm run build` | **Passed**, 60 modules, all three architecture checks included. Rebuilt after the final frontend edits. |
| `BASE_URL=http://127.0.0.1:5173 npm run test:browser` | **9/9 groups passed** against the isolated four-product fixture. Landing static/dynamic comparison, catalog/search/filter/saved/draft behavior, navigation and 320–1440px layouts passed. Search measurement: 3.6ms in this run. |
| `node tests/phase1-browser.js`, same base | **8/8 groups passed** against that fixture, including loading/error/empty states, footer/menu navigation, draft separation, text sizing and Cyrillic font checks. |
| `node tests/account-design-browser.js`, same base | **8/8 groups passed** during this work before the interruption: guest welcome, selection, login/signup, validation, history, failure recovery, mobile menu and account-scene cleanup. |
| `node tests/auth-browser.js`, same base | **Passed** real local phone signup, separate names, SMS test-code verification, cooldown/wrong-code recovery, persisted onboarding, logout/login and password reset for customer/seller paths. |
| `node tests/workspace-browser.js`, same base | **7/7 groups passed** with the existing requested test accounts. Correct logged-in header, role-appropriate dashboard, approved seller redirect, category/delivery fields, separate order/draft tabs, persistence and logout. Screens inspected at 390/1440px; overflow and control-size checks also include 320/768px. |
| `node tests/marketplace-browser.js`, same base, `D1_TEST_STATE=.wrangler/implementation-test-design` | **6/6 groups passed** after the final form/flow changes: real approval/listing creation and edit, exact checkout totals/private orders, fulfillment, two lost responses replaying one order, concurrent D1 allocation/retry/cancellation/restocking, and moderation. |
| `git diff --check` | Passed. |

The seed-only suites used `.wrangler/implementation-test-workspace-seed`, with migrations 0001–0009 applied locally to the fresh fixture. No migration file was changed. The account/workspace/marketplace tests used `.wrangler/implementation-test-design`; the local Worker was restored to that database afterward. Browser-created marketplace listings are archived by the test cleanup; the two requested test accounts and their listing remain available. Credentials are not committed.

Evidence is in ignored `test-results/workspace/`, `test-results/marketplace/`, `test-results/auth/`, `test-results/account-design/`, `test-results/phase1/` and `test-results/report.json`. Desktop seller listing and mobile account screenshots were opened and reviewed. The original browser suite previously failed against five products because it requires exactly four seeded products; isolating its database resolved that fixture mismatch without removing the user's test listing. After the pause, stale Wrangler/Vite processes also caused timeouts and routed requests to the wrong local fixture; stopping the stale sessions and restarting with a separate local registry resolved this. One subsequent phase-one navigation timeout was not reproduced on rerun; the test now captures route/error/screenshot details on failure.

Limits: this verifies local Edge behavior, not the deployed version, live SMS, Safari/Firefox or physical devices. R2/product-photo upload, online payment and external courier/refund processing are not implemented by this change. Listing images remain labeled as representative. Drafts and favorites remain browser-local; submitted orders remain unpaid requests. Existing production SMS configuration, migration/deployment approval and online acceptance requirements still apply. Older sections below describe earlier code states.

## Local login investigation — 7 December 2026

Both existing requested test accounts returned login HTTP 200 and passed real Edge login/reload checks at `http://127.0.0.1:5173`. The reported earlier failure was not reproduced at that address. A duplicate Vite process listened on 5174; requests from 5174 or localhost:5173 were independently confirmed to fail with 403 `invalid_origin`, previously displayed as the generic unavailable message. The running Worker used the intended test database and origin.

Added `dev:api:test` for reproducible local test-account setup, Vite `strictPort`, and explicit development errors for origin/configuration/database failures. A second `npm run dev` now exits with the expected occupied-5173 error. No authentication origin allowlist was broadened. See [LOCAL_TESTING.md](LOCAL_TESTING.md).

Fresh checks: **50/50 unit/integration tests**, build/architecture, and **8/8 account browser groups passed**, including the mapped origin error with retained input and duplicate-submit protection. `npm run test:browser` passed its landing comparison but then timed out at `cards(4)`: the local API correctly returned five products (IDs 1,2,3,4,7), including the requested test listing. This sample-fixture limitation remains; the listing was not removed or hidden to satisfy the old test. No production operation, password reset or deployment occurred.

## Separate surname and given name — 6 December 2026

Branch `codex/separate-account-names`, same application checkout, Node/Edge and isolated local D1 as below. Applied only new migration 0009 locally; 0001–0008 remain unchanged. Both signup types and seller onboarding now have separate required fields, separate persisted values and correct autofill names. Existing combined names remain unchanged with null components; no inferred split.

Fresh results: **50/50 unit/integration tests passed**, including blank/missing/overlong name rejection, both components returned by the account API, application persistence and legacy-row preservation. Build/architecture checks passed. Auth browser signup/verification/onboarding/reset passed with name-prefill and persisted-application assertions; account-design **8/8**, main browser **9/9**, marketplace **6/6** groups passed. Desktop seller signup and mobile customer signup screenshots were visually inspected; responsive assertions cover 320–1440px. `git diff --check` passed.

Historical backup rehearsal through 0002–0009 preserved all four products/four sellers, with integrity ok and zero foreign-key violations. Local Wrangler initially hit sandbox networking restrictions; the local-only retry succeeded. The new migration test initially compared SQLite's null-prototype row to a plain object; normalizing the assertion fixed the test, and the full suite passed afterward. No live SMS, remote database operation, push or deployment occurred. Production needs approval to apply pending migrations through 0009 and deploy; existing SMS/provider launch requirements remain.

## Unified phone authentication — 5 December 2026

Local work in `D:/repos/malchin-website-source/malchin-figma-code`, branch `codex/account-design`, Node 24.12.0, Microsoft Edge through Playwright. Tests used Vite `http://127.0.0.1:5173` and the real local Worker on 8787 with isolated D1 `.wrangler/implementation-test-design`. Migration 0008 was applied only to that local database; original migrations 0001–0007 are unchanged.

| Check actually run | Result |
| --- | --- |
| `npm test` | **49/49 passed**, including nine phone/SMS cases covering persisted signup, verification permissions, challenge ownership/expiry/attempt limits/cooldown, atomic concurrency, rollback, reset/login races, provider failures, test isolation, legacy migration and administrator revocation. |
| `npm run build` | **Passed**, 54 modules; architecture checks included. |
| `npm run deploy:check` | **Passed**, build and Wrangler dry run; no remote migration/deployment. |
| `npm run test:browser` | **9/9 groups passed**, including catalog/saved/drafts, responsive layouts and landing comparison. |
| `node tests/phase1-browser.js` | **8/8 groups passed**, including footer, loading/errors, typography and Cyrillic coverage. |
| `node tests/account-design-browser.js` | **8/8 groups passed**: five account views at 320–1440px, history, validation/visibility, failed/pending login, 200% text/mobile menu, unified navigation, legacy seller redirect/API retry and style cleanup. |
| `node tests/auth-browser.js` | **Passed** real local phone-only customer/seller signup, wrong/right SMS codes, resend cooldown and pending-button recovery, persistence, embedded onboarding/back navigation, logout/login, SMS reset and customer orders. |
| `node tests/marketplace-browser.js` | **6/6 groups passed** with phone accounts, verified operator bootstrap, seller approval/listings, orders/inventory and responsive dashboards. |
| Backup migration rehearsal | December 3 export replayed in memory through **0002–0008**: four products/four sellers preserved, integrity ok, zero foreign-key violations. |

Rehearsed backup: `.wrangler/prelaunch/malchin-catalog-20261203-145100.sql`, 4,585 bytes, SHA256 `3faf8ebfd0c0db1647bdfbb35222e72c5e268f2a90fbbe6d8affb604ea4ef74c`. This is a historical export rehearsal, not a new production inspection. A populated legacy-account fixture also verifies dependent records survive 0008.

Fresh desktop login and mobile seller onboarding screenshots were inspected. Browser evidence is under ignored `test-results/account-design/`, `test-results/auth/` and `test-results/marketplace/`. The landing comparison uses current static HTML as its reference; it does not independently certify a design match. No physical device, Safari or Firefox testing was performed.

SMS tests use `LOCAL_AUTH=1`, `LOCAL_SMS_TEST=1` and a loopback HTTP origin; legacy email regressions use `LOCAL_EMAIL_TEST=1`. No real SMS or email was sent. Provider tests use mocks. Initial runs encountered a stopped Vite server and two test-fixture setup mistakes; these were corrected and the suites above rerun successfully. The auth browser was rerun after adding resend cooldown/pending-state coverage.

No remote migration, push or deployment occurred. SMS provider setup, real Mongolian carrier delivery, approved production migration 0008 and online acceptance remain unverified. [PHONE_AUTH.md](PHONE_AUTH.md) records configuration and account-operation limitations. Older results below describe earlier implementations.

## Account navigation correction — 4 December 2026

The header login/register action is now a native `href="#/account"` link with a consistent label on all routes. Removed the shared, route-dependent header/seller click handler and label mutation. The separate homepage seller-registration action is a native `href="#/sell"` link. No authentication, database or deployment behavior changed.

Fresh results: **40/40** unit/integration tests; production build and **3/3** architecture checks; **9/9** main browser groups; **8/8** account-design groups; navigation checks at five widths plus touch and reduced motion. The new regression explicitly clicks the header account link from home, catalog, seller onboarding, login and customer signup, asserting the `#/account` destination and welcome heading. It checks mobile account navigation from home/catalog/seller pages and separately confirms that the explicit seller CTA still opens `#/sell`. `git diff --check` passed. The landing comparison uses the updated static HTML as its reference; the header label change is intentional. No push or deployment.

## Seller registration entry follow-up — 4 December 2026

The user opened `#/sell` through the existing homepage CTA; that route had not received the account design. It now shares the scene and card styles through the composition root, with Sellers retaining ownership of its onboarding form and API calls. Guest signup/login links, unverified-account guidance, actual phone/location entry, persisted pending status and API errors are all inside the redesigned scene.

Fresh verification: **40/40** `npm test`; build and **3/3** architecture checks; **9/9** main browser groups; **7/7** account-design browser groups (including homepage CTA → `#/sell`, seller/customer links, 320–1440px layouts, simulated non-JSON API failure and successful retry); real local Worker/browser authentication and seller onboarding flow including reload persistence. The previous Phase 1 run remains historical and was not repeated for this follow-up. The first new CTA test waited for a desktop-only button while still in the mobile viewport; correcting the test viewport ordering made it pass.

Desktop/mobile seller form screenshots were visually inspected under `test-results/auth/seller-form-{390,1440}.png`; seller welcome captures are in `test-results/account-design/sell-welcome-{390,1440}.png`. These are ignored local artifacts. The category select retains its dropdown indicator.

Local diagnosis found Vite listening on 5173 and no Worker listener on 8787. Restarted only the Worker with `.wrangler/implementation-test-design`, `AUTH_ORIGIN=http://127.0.0.1:5173`, `LOCAL_AUTH=1`, `LOCAL_EMAIL_TEST=1`. The user's Vite process was preserved. Local mail is captured, not delivered to real inboxes. No production changes, push or deployment.

## Account design — 4 December 2026

Local branch: `codex/account-design`, based on clean `main` at `4ce00e5`. Node 24.12.0; installed Microsoft Edge through Playwright. Worker at `127.0.0.1:8787`, Vite at `127.0.0.1:5173`, with `BASE_URL` explicitly set. Migrations 0001–0007 were applied only to disposable `.wrangler/implementation-test-design`; no migration source was changed.

| Check actually run | Result |
| --- | --- |
| `npm test` | **40/40 passed** (unit/integration, including authentication, authorization, migrations, orders, inventory and architecture). |
| `npm run build` | **Passed**, 54 modules; all 3 architecture checks passed. |
| `npm run test:browser` | **9/9 groups passed**, including unchanged landing comparison, catalog, saved items, drafts, seller entry and responsive routes. |
| `node tests/phase1-browser.js` | **8/8 groups passed**, including footer, responsive typography, loading/error/empty states and Cyrillic coverage. |
| `node tests/account-design-browser.js` | **6/6 groups passed**: five guest views at 320/390/768/1024/1440px; Back/history; password visibility and confirmation; simulated failed/pending requests and duplicate-submit prevention; 200% login text/reduced motion/mobile menu; style cleanup when leaving the account route. |
| `node tests/auth-browser.js` | **Passed against the real local Worker/D1**: seller and customer registration, customer role, session cookie, reload persistence, email verification, login, password reset, persisted pending seller application and logout. |
| `git diff --check` | **Passed**. |

Visual screenshots were generated under ignored `test-results/account-design/` for welcome, login, account choice and both registration forms at 390px and 1440px, plus the login at 200% text size. Desktop/mobile login, mobile account selection and desktop seller registration were inspected visually. Browser assertions confirm one page heading, accessible field labels, 44px-or-larger controls and no horizontal overflow on the tested guest layouts. The new account report is `test-results/account-design/report.json`.

The sandbox initially blocked Wrangler networking/loopback and Edge startup; the approved local-only retries outside the sandbox succeeded. All browser tests used the isolated local D1 and explicit `LOCAL_AUTH=1`, `LOCAL_EMAIL_TEST=1`, `AUTH_ORIGIN=http://127.0.0.1:5173`. Mail was captured through the local test transport, **not sent to real inboxes**. Failure/pending-request UX in the design suite uses an intercepted 503 response; the separate auth suite exercises real successful API persistence.

Limits: Edge on Windows only, not physical devices or Safari/Firefox. Phone-number authentication, variable-duration remember-me sessions and real inbox delivery are not introduced by this UI change. Seller selection still requires the existing verified-email onboarding and administrator approval. No production service was modified or retested; earlier launch blockers remain applicable.

## Existing-deployment pre-launch inspection — 3 December 2026

Current direction and full evidence: [PRELAUNCH.md](PRELAUNCH.md). Separate staging is deferred by the owner. This section supersedes earlier statements that production had not been inspected and the earlier unresolved dependency-audit result.

| Check actually performed this turn | Result |
| --- | --- |
| Local Git/scripts/configuration | Branch started at `codex/marketplace-implementation` / `8addeb1`; only the pre-existing brief was untracked. `deploy:worker` still implicitly migrates remotely; no deployment script/pipeline or binding was changed. |
| Remote Git ref | Read-only `git ls-remote` confirms main `debdc313ba0331f34f6ac055aac0cf37d1bff346`. GitHub connector access failed; no push/fetch/merge was performed. |
| Cloudflare serving deployment | `deployments list`, `deployments status --json` and version details confirm deployment `6d17967b-b1a3-4492-b95a-5aedfe022ea1`, version `13bba85a-e0eb-4eaa-a643-a7d6f4b5b863`, 100% traffic, deployed 19 November 2026. |
| Live configuration | Version and Worker settings both bind the expected D1 UUID and ASSETS. Existing Custom Domain malchin.store confirmed. Only these two bindings exist; secret list empty. workers.dev and previews enabled. |
| Live public requests | Homepage and catalog 200; auth/me 404. Existing workers.dev hostname also publicly 200. GETs only; no online registration, email request, order or other mutation. |
| Live frontend identity | Built remote-main commit in an ignored isolated source directory. Four homepage JS/CSS files are byte-identical to live assets; HTML matches after removing carriage returns. Backend Git SHA is not annotated on the serving version, so no unsupported exact backend-source claim is made. |
| Live D1 SELECT/PRAGMA inspection | 0001 alone applied; four sample products/four sellers, no account/order schema. quick_check ok, foreign-key check empty; all query results report zero rows written and changed_db:false. |
| Requested backup | Export downloaded to `.wrangler/prelaunch/malchin-catalog-20261203-145100.sql`, 4,585 bytes; SHA-256 `3faf8ebfd0c0db1647bdfbb35222e72c5e268f2a90fbbe6d8affb604ea4ef74c`. Recovery bookmark recorded in PRELAUNCH.md. Export may briefly pause queries but does not modify business data. |
| Actual export restore/upgrade | Restored in-memory SQLite and separately local Wrangler D1 at `.wrangler/prelaunch/restore-test`; applied 0002–0007 locally, preserved every existing product/seller field, integrity/FKs passed, zero accounts/orders invented. Local marketplace preflight returned eight zero anomaly/guard counts. |
| New backup verifier | `node scripts/verify-prelaunch-backup.js <actual-backup>` passed. Unit coverage also rejects corrupt exports, unknown/newer migration baselines and paths outside the backup directory. |
| `npm test` | **40 passed, 0 failed**, including the new backup regression and previous auth/security/ownership/inventory tests. |
| `npm run build` | Passed, 53 modules; all three architecture checks passed. |
| Existing-resource release config and dry run | Generator/checker passed; `wrangler deploy --dry-run --config .wrangler/release/production.json` passed, 63.38 KiB Worker / gzip 17.67 KiB. No upload/deployment. Proposed mail sender remains unverified. |
| Fresh online npm audit | **0 vulnerabilities reported**, using `npm audit --cache .npm-cache --json`. The previous approval-service/network obstacle no longer blocked this check. No dependency change was needed. |
| Access/DNS/build configuration API | 403 for Access app listing, DNS API and Workers Builds triggers; current credential lacks those inspection capabilities. Worker/domain/zone/D1 metadata worked. No inference that the inaccessible policy/pipeline is configured correctly. |
| Public mail DNS | Default Resend root/auth-subdomain DKIM/SPF/MX names and auth-subdomain DMARC returned ENOTFOUND on the resolver used; no conclusion about other selectors/providers. |

The first Cloudflare check failed inside restricted networking; the approved network-enabled retry succeeded without manual login or credential disclosure. An initial isolated old-source build used the wrong working directory and failed; rerunning from the archived source directory passed and supplied the matching asset evidence. No application workaround was required.

This turn changed operator tooling/tests and documentation, not runtime UI/backend logic. Browser mutation/visual suites were not repeated; their prior local results below remain historical. Real hosted verification/reset, admin bootstrap, seller/order writes, Access enforcement and CPU/load acceptance are pending the explicit online-test/deployment approvals. The backup and sanitized inspection artifacts remain ignored under `.wrangler/prelaunch/`; they are not part of Git.

## Production launch preparation — 3 December 2026

Branch: `codex/marketplace-implementation`, audited starting at `b5c082e`. The only pre-existing uncommitted file was `MALCHIN_CODEX_IMPLEMENTATION_BRIEF.md`, preserved untouched. This section supersedes earlier test counts for this work. Findings and limitations are in [LAUNCH_AUDIT.md](LAUNCH_AUDIT.md); configuration/commands and approval gates are in [LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md).

| Fresh check actually run | Result |
| --- | --- |
| `npm test`, Node 24.12.0 | **39 passed, 0 failed**. Includes login/reset race, mail rejection/receipt/failure cleanup, token races, headers, role revocation, upgrade boundaries 0001–0005, completion backfill, bootstrap refusal/atomic audit, config isolation, cancellation headroom, terminal allocations, concurrent state changes and injected rollback failures. |
| `npm run build` | Passed, 53 frontend modules; all 3 architecture checks passed. Built again after checkout recovery changes. |
| `npm run db:migrate:local -- --persist-to .wrangler/implementation-test-launch-audit` | All 7 migrations accepted by a fresh local workerd/D1 database. No remote migration. |
| Original migration comparison | 0001–0005 byte-identical to `git show b5c082e:migrations/<file>`. Existing `wrangler.jsonc`, package manifest and lockfile unchanged. |
| `node tests/browser.js`, `BASE_URL=http://127.0.0.1:5173` | All 9 groups passed. |
| `node tests/phase1-browser.js`, same base | All 8 groups passed, including 320–1440px, Cyrillic font coverage, shared typography, footer links, sample/loading/error/empty states. |
| `node tests/navigation-browser.js`, same base | All 5 widths plus touch and reduced-motion checks passed. |
| `node tests/auth-browser.js`, same base | Actual local Worker/D1 registration, cookie persistence, verification, login, seller application, logout and password reset passed using explicit local mail transport. |
| `node tests/marketplace-browser.js`, same base, `D1_TEST_STATE=.wrangler/implementation-test-launch-audit` | **6 groups passed**, including real D1 competing requests, approval/ownership, price snapshots, fulfillment/cancellation/moderation, role-promotion session revocation, two lost post-commit responses replaying one order, and the reload/history safeguard. |
| `node tests/d1-browser.js`, same base/state | All 4 groups passed; temporary seed changes restored. |
| `wrangler d1 execute ... --local --persist-to .wrangler/implementation-test-launch-audit --file scripts/preflight-marketplace.sql` | quick_check `ok`, foreign-key results empty, all eight anomaly/guard counts zero. Synthetic test accounts and orders remain only in disposable local state. |
| `node tests/production.js`, `BASE_URL=http://127.0.0.1:8787` | All 6 built routes passed after rebuilding/restarting the local Worker. Images decoded; no failing response/runtime assertions. This is **not** a hosted production test. |
| Explicit GET `/` and `/api/auth/me` on local Worker | 200; no-referrer, DENY framing and CSP frame-ancestors assertions passed on both static HTML and API. Wrangler parsed the static `_headers` rule. |
| Production release generator/checker + `wrangler deploy --dry-run --config .wrangler/release/production.json` | Passed; no upload/deployment. Proposed exact origin/sender, existing DB binding and disabled alternate hosts packaged successfully. |
| Staging configuration guard + dry run | Passed with a clearly named **synthetic UUID fixture**, `test-results/staging-packaging-fixture.json`; Worker bundle 63.33 KiB / gzip 17.66 KiB. This proves local packaging only; no staging D1 exists or was provisioned by this work. Missing/shared D1 IDs and unsafe configuration are rejected by tests. |
| `git diff --check` | Passed; Windows LF/CRLF notices are not validation failures. |
| Fresh `npm audit --cache .npm-cache --json` | **Not verified.** Restricted-network attempt failed to reach the registry. The elevated retry was not executed because automatic approval review hit a usage limit; this was a review-service failure, not a security finding. Earlier zero-advisory results below are historical, not a current audit. |

Tests used Windows Edge and the local Worker on 8787 with Vite on 5173, `AUTH_ORIGIN=http://127.0.0.1:5173`, `LOCAL_AUTH=1`, `LOCAL_EMAIL_TEST=1`. Workspace-local Wrangler logs/registry were used. Reports/screenshots are ignored under `test-results/`; current mobile checkout and desktop administration screenshots were opened and visually reviewed. The local Worker was restarted after the final build to avoid stale asset indexes. No claim is made about Safari/Firefox/physical mobile rendering.

Two development test failures were corrected before the passing runs: a brace typo in the new test's race interceptor and a network-error locator with one incorrect Mongolian word. The marketplace test was rerun successfully after the locator correction. These were test defects, not bypassed assertions. The final unit suite was rerun after adding the missing-trigger bootstrap refusal test.

**Not performed:** any push/merge, remote resource creation, production/staging schema inspection, remote migration/bootstrap, DNS/secret/Access change, real provider delivery, production CPU/load test, deployment or live-browser test. Staging acceptance is pending in [STAGING_CHECKLIST.md](STAGING_CHECKLIST.md). Domain ownership was supplied by the user, not independently verified. Production launch remains blocked by the operational/business gates in the runbook.

## Initial marketplace implementation — 3 December 2026 (earlier run)

Branch: `codex/marketplace-implementation`. Latest implementation details, file inventory, local setup and launch blockers are in [IMPLEMENTATION.md](IMPLEMENTATION.md). Everything below in this section was run locally; older deployment statements later in this document are historical.

| Verification actually run | Final result |
| --- | --- |
| `npm test` on Node 24.12.0 | 28 passed, 0 failed; includes real SQLite auth, ownership, pricing, concurrency, idempotency, immutable snapshots and rollback tests |
| `npm run check:architecture` (also part of build) | 3 passed; expanded table ownership, public module imports, runtime separation and acyclic graph |
| `npm run build` | Passed, 53 frontend modules |
| `npm run db:migrate:local -- --persist-to .wrangler/implementation-test-final` | All 5 migrations applied to a fresh disposable local database; 0001 remains unchanged from the starting commit |
| `npm run test:browser`, `BASE_URL=http://127.0.0.1:5173` | 9 groups passed, including catalog/search/saved/local-draft regression, actual account entry and landing consistency |
| `node tests/phase1-browser.js`, same base | 8 groups passed; 320–1440px layouts, typography, Mongolian Cyrillic coverage, sample flags, unavailable data and footer navigation |
| `node tests/navigation-browser.js`, same base | 360/390/768/1280/1440px keyboard/click/outside/route checks, plus real touch emulation and reduced-motion scroll behavior passed |
| `node tests/auth-browser.js`, same base | Registration → session/reload → local email verification → login → persisted pending seller application → logout → email password reset → login passed against Worker/D1 |
| `node tests/marketplace-browser.js`, same base and `D1_TEST_STATE=.wrangler/implementation-test-final` | 5 groups passed: approval/listings, checkout/private orders, seller fulfillment, concurrent allocation/retry/cancellation, admin moderation. New listing form, checkout and admin screens fit all five requested widths |
| `node tests/d1-browser.js`, same base/state | 4 groups passed: public API, real DB-to-UI changes, failure/retry, empty-state recovery. Sample mutations restored |
| `node tests/production.js`, `BASE_URL=http://127.0.0.1:8787` | All 6 built routes loaded with images decoded; **local Worker assets**, not production hosting |
| `npm run deploy:check` | Build and `wrangler deploy --dry-run` passed. No remote migration or deployment. Worker bundle 62.10 KiB (17.36 KiB gzip) at that check |
| Dependency audit after patched `ws` 8.23.0 override | 0 vulnerabilities reported; previous advisory affected local Wrangler/Miniflare tooling |
| `git diff --check`; original migration/deployment config comparison | Passed; no changes to `migrations/0001_catalog.sql` or `wrangler.jsonc` |

Browser runs used installed Microsoft Edge. Reports/screenshots are in ignored `test-results/report.json`, `phase1/`, `navigation/`, `auth/`, `marketplace/` and `d1/`. Desktop and mobile screenshots were opened and visually reviewed, including homepage/footer, seller onboarding, checkout and seller orders. The landing comparison uses current HTML with JS removed, so it proves dynamic consistency rather than independent design approval. Test selector ambiguities from reusing prior fixtures were fixed and the suite rerun on a fresh local database.

No production database, sender inbox, hosted domain, real payment, courier, production CPU/concurrency budget or live deployment was tested. `tests/live-browser.js` was not run. All sample listings remain samples and cannot create real orders. Production email verification/reset remain unavailable until sender/secrets/origin are configured. There are no outstanding failures in the final local suites; production readiness is explicitly not claimed.

## Historical verification — 18 November 2026

Selected project: `D:\repos\malchin-website-source\malchin-figma-code`.

- `npm test`: all 6 framework/router/search tests pass.
- `npm run build`: Vite production build passes, 27 modules.
- `npm run test:browser`: all 9 interaction groups pass in headless Microsoft Edge.
- Approved landing page: exact computed styles and element geometry match `preview.html` at 1440px and 390px; full-page screenshots match within a small GPU image-rasterization tolerance. Original reference CSS/artwork are unchanged.
- New pages: Products, Product details, Saved, Orders and Seller registration fit 320, 390, 768, 1024 and 1440px without horizontal overflow (25 route/width combinations).
- Search: live matching, keyboard autocomplete, Escape, IME composition, clear/reset, combined filters, sorting and query reload pass. Final local typing-to-result sample: approximately 4.3ms, against a 200ms smoke budget. This is not field INP.
- State: saved items persist; keyed card identity survives favorite changes; local order drafts persist and delete correctly; seller validation succeeds without storing personal data.
- Navigation: separate pages, deep links, browser Back, missing routes/products, mobile menu and success-message focus pass.
- Component lab: observed attributes/properties, CustomEvents, Shadow DOM isolation, custom-property theming, outside Light DOM CSS, hooks and signals pass.
- No browser runtime errors or failed HTTP responses in the suite.
- `node tests/production.js`: all six built routes load and visible images decode successfully, without runtime errors or failed responses.

Reports/screenshots are generated under ignored `test-results/`. The approved landing has not been redesigned. New product-detail image sizing was corrected after reviewing mobile screenshots.

Limitations: four sample listings; orders are local drafts, registration is a form demonstration. No authenticated accounts, Supabase writes or real transactions are added in this prototype. The separate Next.js/Supabase project is unchanged. Production Core Web Vitals still require representative device/network or field measurement.

## D1 integration — 19 November 2026

- Remote database `malchin-catalog` is migrated and bound to the production Worker. Four sample products and four public sample seller profiles were preserved.
- `npm test`: all 10 tests pass, including actual SQLite migration/constraint/visibility queries and client atomic pagination/error handling.
- Production build passes. Repeated remote migration reports no migrations to apply, preserving existing records.
- Local D1 browser testing changed and restored a product price and seller name; changes reached the API, product details and homepage without rebuilding.
- Live D1 browser checks pass for paginated reads, seller data, invalid inputs, rejected public writes, API error/retry and an empty database. Production records were not changed by browser tests.
- Live interaction suite passes all nine groups over validated TLS 1.3: search/autocomplete, filters/sort, saved items, local draft orders, seller form, navigation, responsive layouts and component lab. All five additional pages fit widths 320, 390, 768, 1024 and 1440px. No runtime errors. Typing-to-result sample was 5.7ms (not field INP).
- Local visual/interaction suite passes all nine groups. The current user-approved `index.html` without application rendering is the visual baseline. This preserves the user's `f2e93ea` removal of the hero benefits section instead of comparing against the older `preview.html`.
- Landing CSS and artwork were not modified. Database content replaces matching card fields, with no hardcoded catalog fallback on failure.

Latest production Worker version: `852359a1-1c39-4b0d-b92e-2d217bf73e5a`. The API is read-only for visitors; orders remain local drafts and registration remains a demonstration. Catalog administration currently uses authenticated Cloudflare D1 Console/CLI; there is no seller/admin write UI yet.

## Modular monolith — 19 November 2026

The code is organized into Catalog, Sellers, Saved and Orders modules. The browser and Worker are composition roots; business state, renderers and queries belong to their modules. The single Cloudflare deployment and shared D1 schema are retained.

- All 15 unit/integration tests pass, including public-entry imports, runtime/layer boundaries, acyclic business-module dependencies, SQL ownership, immutable catalog snapshots and separate Saved/Orders persistence.
- `npm run build` passes and now runs the architecture checks automatically. Vite builds 42 modules. The main JavaScript bundle is about 24.6 kB (9.1 kB gzip).
- Local D1 integration passes: a temporary local product/seller edit reaches API, details and homepage; test data is restored afterward. API validation, visibility, denied writes, outage/retry and empty-catalog behavior pass.
- The local browser suite passes all nine groups, including exact landing geometry/styles and desktop/mobile screenshot comparisons, search/IME, filters, saved items, draft orders, seller demonstration, route recovery, 25 responsive page/width combinations and component lab. Local search sample: 4.1 ms, not field INP.
- No changes to approved `index.html`, landing styles, public artwork, database migrations or Wrangler bindings.
- Local testing encountered a Windows `EPERM` asset-watcher failure and an older Worker on port 8787. Testing the completed build on a fresh isolated Worker at port 8788 resolved the stale-script 404; the application API continued returning valid data.
- Remote deploy reports no pending migrations. Live D1 API/error/empty-state checks pass without mutating production data. All nine live browser groups pass over validated TLS 1.3; live typing-to-result sample: 2.9 ms (not field INP).

Production Worker version: `2dc1a231-0250-4c85-b30c-116337775dba`. See [architecture](ARCHITECTURE.md) for module contracts and dependency rules.

## Phase 1 — 3 December 2026 (local only)

The custom Malchin JS framework, Web Components, module boundaries, Cloudflare Worker and D1 schema are preserved. No authentication, new migration, production mutation, deployment, commit or push was performed. Local testing applied the existing migration to a separate database under `.wrangler/phase1`.

### UI and typography

- Removed competing font declarations from the three active `preview*.css` files. Shared typography now uses tokenized families, sizes, weights and line heights in `src/typography.css`, including the Shadow DOM base contract.
- The original 10px seller metadata, 12px step descriptions and 11px footer text were replaced with readable shared sizes. Body text is 16px, regular labels/actions at least 14px, and secondary metadata at least 13px at the default browser text size.
- Browser platform-font inspection confirmed Georgia was falling back for Mongolian Ө/Ү. Times New Roman now covers all glyphs in the heading sample `Монгол Өө Үү Ёё`; Segoe UI covers the body sample. No external font request is added. See `TOKENS.md` for the responsible old selectors and declarations.
- Homepage and Shadow DOM product titles now have identical family, size, weight and line height. Card pricing uses the same size/weight and tabular numerals.
- Redesigned the footer with the header's brand mark, restrained cream/brown/red styling, grouped links, mobile columns, consistent spacing and an explicit local-draft notice.
- Aligned page content widths, increased form readability, prevented step-arrow/text collisions, normalized navigation breakpoints and fixed header overflow with 200% root text sizing using container queries.
- Reviewed generated desktop/mobile screenshots of the homepage, catalog, product details and seller form. Existing artwork was retained.

### Business logic audit and fixes

| Area | Finding and result |
| --- | --- |
| Filters | Invalid URL categories/locations/sorts could disagree with the visible controls; invalid maximum prices bypassed normal input constraints. Canonical URL state now uses the same constraints as the controls. Zero is a valid ceiling; fractional, negative, unsafe and nonnumeric amounts are rejected. |
| Sorting/pricing | Integer MNT prices remain unmodified. Ascending/descending sort has an ID tie-breaker and does not mutate the catalog. Zero and maximum safe integer formatting are tested. No per-kilogram, whole/half, payment or delivery-fee calculation is invented. |
| Homepage | Cards and actions were tied to seed IDs 1–4, excluding other products. Four slots now show current catalog rows, filter before slicing, and bind details/favorites to actual IDs. Loading/error/empty states hide sample slots and offer appropriate recovery. |
| Saved items | Empty-filter reset navigated out of Saved; autocomplete included unsaved products; missing product IDs were invisible and could not be removed. Reset now stays in Saved, suggestions use saved products, and unavailable IDs have an explicit removal action. Existing ID-only persistence and keyed card behavior remain intact. |
| Seller data | UI always labeled sellers/listings as samples, independently of database flags. The existing Sellers public read projection now supplies `sellerIsSample` to Catalog; labels distinguish product and seller flags without claiming verification or introducing private data. Private sellers/unpublished products remain excluded. |
| Order drafts | Drafts whose products disappeared were silently skipped, leaving blank lists and no deletion control. They now remain visible as unavailable and can be deleted without inventing a price. Normal drafts still persist/reload/delete and retain pickup/delivery preferences. |
| Demo boundaries | The footer, catalog/detail notices, order heading and three-step instructions explicitly describe local drafts. Order prices are described as current catalog amounts, not a confirmed order total. Seller registration remains a validation-only demo with no account creation or personal-data persistence. |

### Checks performed

- `npm test`: **18 passed**, including new query/price/sample-label regressions and the existing architecture, SQLite, visibility, state and framework tests.
- `npm run build`: **passed**, including the three architecture checks; Vite built 45 modules.
- `BASE_URL=http://127.0.0.1:5173 npm run test:browser`: **all 9 groups passed**, including rendering consistency, navigation, IME/search, sorting/filtering, saved items, drafts, registration, component behavior and 25 route/width combinations.
- `BASE_URL=http://127.0.0.1:5173 node tests/phase1-browser.js`: **all 8 groups passed**. Covers the confirmed regressions, changed catalog IDs, independent sample flags, loading/error/empty states, footer links, menu behavior, Light/Shadow DOM typography, long Cyrillic content, large prices, 200% root text sizing, actual Windows font usage and 30 route/width combinations at 320/390/768/1024/1440px. No horizontal page overflow or visible text below 13px was detected at default sizing.
- `BASE_URL=http://127.0.0.1:5173 D1_TEST_STATE=.wrangler/phase1 node tests/d1-browser.js`: **all 4 groups passed**. Temporary local price/seller edits reached the API, homepage and product details and were restored. Pagination, denied public writes, invalid inputs, outage/retry and empty-catalog behavior passed.
- `BASE_URL=http://127.0.0.1:8787 node tests/production.js`: **all 6 built routes passed**, with visible images decoded and no failed responses/runtime errors. The first attempt encountered stale asset paths in the long-running Wrangler server after rebuilds (404s for newly hashed bundles). Restarting the local Worker against the completed `dist/` resolved the issue; no application workaround or deployment was needed.
- Browser automation used headless Microsoft Edge on Windows. No browser runtime errors were reported in the passing interaction suites. Reports/screenshots are in ignored `test-results/`, with Phase 1 evidence in `test-results/phase1/`.
- Wrangler initially attempted to write logs/registry outside the workspace. Local verification used workspace-local `WRANGLER_LOG_PATH` and `WRANGLER_REGISTRY_PATH` instead; no elevated access was needed.

### Files changed

Paths are relative to the application repository, except the parent instructions file.

| Files | Purpose |
| --- | --- |
| `index.html`, `components.html` | Shared style loading, footer markup, sample labels and accurate prototype copy |
| `preview.css`, `preview-homepage.css`, `preview-marketplace.css` | Remove conflicting typography/old footer rules while retaining homepage layout/artwork |
| `src/typography.css`, `src/footer.css`, `src/pages.css` | Shared type contract, redesigned footer, route spacing and responsive fixes |
| `src/tokens/primitives.css`, `src/tokens/brand.css`, `src/tokens/components.css` | Cyrillic-capable font stack, readable type scale, muted brand red and common card typography |
| `src/components/shared.js`, `src/components/product-card.js` | Explicit Shadow DOM typography and truthful sample/seller labels |
| `src/main.js` | Data-driven homepage slots and correct loading/filter/action behavior |
| `src/modules/catalog/client/query.js`, `src/modules/catalog/client/pages.js` | Validated URL filtering/sorting, saved search/reset/unavailable handling and detail labels |
| `src/modules/catalog/server/repository.js` | Expose seller sample flag through the existing public projection |
| `src/modules/orders/client/page.js` | Visible/removable unavailable drafts and current-price disclaimer |
| `src/shared/format.js`, `src/shared/ui/page.js` | Shared sample labels and prototype notice |
| `tests/catalog-query.test.js`, `tests/phase1-browser.js`, `tests/d1.test.js`, `tests/d1-browser.js` | Regression coverage and isolated local D1 test-state selection |
| `README.md`, `docs/TOKENS.md`, `docs/PAGES.md`, `docs/D1.md`, `docs/VERIFICATION.md`, `../AGENTS.md` | Update architecture/design facts, audit and verification records |

### Remaining limitations

The four seeded listings are still sample data; their prices, weights and seller claims are not validated real inventory. Orders and favorites remain local to the browser, and drafts do not reserve inventory or lock a price. Whole/half purchases, real order processing, delivery booking, payments and authentication are not implemented. No authentication work was started. Hero rotation and the delivery animation remain outside Phase 1.

Catalog filtering still loads at most 2,000 rows for local search. Browser tests exercised Edge on Windows, not Safari/Firefox or physical mobile devices. The declared system-font fallbacks can vary on other operating systems. Production data, dashboard configuration and deployment behavior were not reverified. The visual comparison checks current static/dynamic rendering consistency, not an independent design-approval baseline.
