# Phone accounts and unified entry — 5 December 2026

**December 6 update:** signup and seller onboarding have separate required `Овог`/`Нэр` fields, persisted through additive migration **0009**. Include pending migrations through 0009 in the approval-gated release below. Existing combined names are preserved and are not automatically split. New API payloads use `lastName` and `firstName` instead of `name`. Phone/password authentication and SMS requirements remain unchanged.

This supersedes the earlier email-signup and separate seller-registration instructions. New customer and seller accounts use a Mongolian phone number and password; neither registration form nor the registration API accepts email. All account steps live under `#/account`. `#/sell` only redirects to the account-type choice. Malchin JS, module boundaries, the Worker and D1 remain in place.

## User flow

Welcome → login, or create account → customer/seller choice → name, phone, password and confirmation → SMS verification. Customers then use their account/orders. Sellers continue to the embedded location/category application without leaving the account flow. Their verified phone is prefilled and cannot be replaced with an unverified contact number. Administrator approval still controls listing permissions. Selecting seller never grants a role.

Forgot password requests an SMS code, then accepts that code and a new password. Successful recovery revokes existing sessions and all outstanding email/SMS challenges. Verification also rotates the session. Local test codes are explicitly labelled as unsent test messages.

Existing email accounts and valid email recovery links are preserved through legacy API compatibility. New signup is phone-only. There is no self-service email-to-phone account linking, phone-number change, or lost-SIM recovery procedure yet. Decide how to handle these cases before public launch; do not manually assign an unverified phone to another person's account.

## Migration 0008

`0008_phone_auth.sql` renames the unique `users.email` login column to `login_identifier` and adds generated email/phone read columns, a phone verification flag, bounded SMS challenges and credential-revocation triggers. Existing account IDs, password hashes, verification flags and dependent rows are preserved. No parent table is dropped or rebuilt; migrations 0001–0007 are unchanged. Auth owns the new `phone_challenges` table.

This is a coordinated code/schema release: older marketplace Workers that insert into `users.email` cannot write to the new generated column. Do not roll back to an older marketplace Worker against schema 0008. Prepare a forward fix or an explicitly approved restore plan that accounts for writes after the backup. Local rehearsal is not permission to migrate production.

## Security behavior and limits

- Passwords retain the existing scrypt policy (12–128 characters). Sessions retain hashed tokens, seven-day expiry, HttpOnly/SameSite=Lax and production Secure `__Host-` cookies. State-changing requests require the configured exact Origin. Verification and seller ownership remain server-enforced.
- Six-digit codes are generated cryptographically, stored only as challenge-bound HMAC-SHA256 digests, expire after five minutes and allow at most five attempts. Challenges are tied to user and purpose; resending replaces the previous challenge after a 60-second cooldown. Consumption and credential revocation run in an atomic database batch. Role or identifier changes invalidate outstanding codes.
- SMS sends are limited to five requests per phone and twenty per IP per fifteen minutes, shared between verification and recovery. Code requests are also throttled. Provider failures produce an error and delete the failed challenge; they never report verification success.
- Production responses do not expose codes. The adapter's accepted/queued response does not prove delivery. Monitor provider failures and verify delivery on real devices. Distributed abuse and SMS spending still require provider controls, spending alerts and invited access during pre-launch. Phone verification is not a claim of seller identity or product quality.
- Recovery uses generic first-response wording for unknown numbers, but registration conflicts and resend cooldowns can reveal whether a number has an account. Do not claim complete account-enumeration resistance. Phone recycling/SIM takeover and administrator recovery policy remain operational risks.

## SMS provider configuration

An outbound Twilio Messages adapter is implemented and tested with mocked provider responses. No provider account was configured and no real SMS was sent. An alternative provider can implement the server-side `SMS.send({to,text})` adapter, returning a nonempty receipt `id`; that requires explicit Worker integration, not a text environment variable.

| Setting | Required value / storage |
| --- | --- |
| `AUTH_ORIGIN` | Exact origin `https://malchin.store`, using the existing reviewed release configuration. |
| `SMS_CODE_SECRET` | Worker secret: cryptographically random, at least 32 characters; generate/store securely, never commit or paste into chat. Rotation invalidates pending codes. |
| `TWILIO_ACCOUNT_SID` | Worker secret: the account SID (`AC…`) for the configured service. |
| `TWILIO_AUTH_TOKEN` | Worker secret: that account's auth token. |
| `TWILIO_MESSAGING_SERVICE_SID` | Worker secret: Messaging Service SID (`MG…`) with a suitable sender configured. |
| `LOCAL_AUTH`, `LOCAL_SMS_TEST`, `LOCAL_EMAIL_TEST` | Omit from production. Test SMS requires both local auth and a loopback HTTP origin; it is never a production fallback. |
| `MAIL_FROM`, `RESEND_API_KEY` | Only needed if supporting existing email accounts. New phone signup does not use email or email DNS. |

For Twilio, the owner must configure billing, a Messaging Service sender, Mongolia permissions, and spending/fraud controls. Use a brand-appropriate alphanumeric sender such as `MALCHIN` after confirming its availability for the account. Twilio's Mongolia guidelines say international long codes are unsupported on G-Mobile and Mobicom and recommend an alphanumeric sender. Test delivery on the carriers your customers use. [Mongolia SMS guidelines](https://www.twilio.com/en-us/guidelines/mn/sms).

Enable Mongolia in the account's Messaging Geo Permissions and disable unused destinations. These permissions are managed in Twilio Console. [SMS Geo Permissions](https://www.twilio.com/docs/messaging/guides/sms-geo-permissions). The adapter submits `To`, `Body` and `MessagingServiceSid` to the account Messages endpoint and validates the returned message SID/status. [Messages API](https://www.twilio.com/docs/messaging/api/message-resource).

## Local verification

Run from `malchin-figma-code/`. Keep one isolated local database path consistent; none of these commands targets remote D1. On Windows, use workspace-local Wrangler logs/registry where needed.

```powershell
$env:WRANGLER_LOG_PATH="$PWD/.wrangler/logs"
$env:WRANGLER_REGISTRY_PATH="$PWD/.wrangler/registry"
npm run db:migrate:local -- --persist-to .wrangler/implementation-test-design
npm run build
npm run dev:api -- --persist-to .wrangler/implementation-test-design --var AUTH_ORIGIN:http://127.0.0.1:5173 --var LOCAL_AUTH:1 --var LOCAL_SMS_TEST:1 --var LOCAL_EMAIL_TEST:1
```

In another terminal run `npm run dev -- --host 127.0.0.1`. Use its printed port and match `AUTH_ORIGIN` if it changes. Open `http://127.0.0.1:5173/#/account`. Both Vite and the Worker must be running.

```powershell
$env:BASE_URL='http://127.0.0.1:5173'
npm test
node tests/auth-browser.js
node tests/account-design-browser.js
$env:D1_TEST_STATE='.wrangler/implementation-test-design'
node tests/marketplace-browser.js
```

Tests create local test users/orders. Their code transport is local-only; passing them does not establish real SMS deliverability. See [VERIFICATION.md](VERIFICATION.md) for actual results.

## Approval-gated online procedure

Do not execute the following remote changes without explicit approval. Use [PRELAUNCH.md](PRELAUNCH.md) for backup, invited access and deployment review. Its December 3 live inspection is historical; re-inspect the serving version, migrations and bindings before release.

1. Confirm invited-only access on the custom hostname and all alternate Worker URLs. Review the exact Git commit and pipeline behavior. Take a fresh backup, record its hash, and rehearse pending migrations against that data. The supplied backup verifier deliberately accepts only the previously inspected 0001-only schema; reassess it if the current schema differs.
2. Configure the SMS provider and approved Worker secrets individually. Each `secret put` is a remote change, even though no source is pushed:

   ```powershell
   npx wrangler secret put SMS_CODE_SECRET
   npx wrangler secret put TWILIO_ACCOUNT_SID
   npx wrangler secret put TWILIO_AUTH_TOKEN
   npx wrangler secret put TWILIO_MESSAGING_SERVICE_SID
   ```

3. Review `AUTH_ORIGIN=https://malchin.store`, existing DB/ASSETS bindings, production absence of test flags, and the actual generated release configuration. After approval, apply pending migrations separately from deployment. Stop after any error:

   ```powershell
   npx wrangler d1 migrations list malchin-catalog --remote
   npx wrangler d1 migrations apply malchin-catalog --remote
   ```

4. Build/test and deploy the exact reviewed artifact using PRELAUNCH.md's generated production configuration and explicit deploy command. Do not use `npm run deploy` or `deploy:worker`, which combine migrations with deployment. Code, schema and origin configuration must be released together; keep access restricted during the maintenance window.
5. On real invited phones: register both roles without email; receive/verify SMS; try incorrect, expired and reused codes; resend; log out/in; reset password and confirm an old browser session is rejected. Check duplicate-phone handling and provider outages. Confirm that codes never appear in production API responses, UI or application logs.
6. Complete seller onboarding in the same account flow, verify persisted location/phone and pending approval. Bootstrap only an owner-approved, SMS-verified operator account: generate SQL with `node scripts/prepare-admin-bootstrap.js <operator-uuid>`, review it, and execute remotely only with separate approval. It requires both 0007 and 0008 revocation triggers, refuses a second initial administrator, revokes sessions/codes and records the role change. Log in again afterward.
7. Test approved listings, ownership rejection, unpaid orders, inventory, cancellation/retry behavior and existing business decisions from PRELAUNCH.md. Keep public launch blocked until delivery, recovery, administrator access and the existing marketplace acceptance checks pass.

No remote migration, secret change, DNS change, push or deployment was performed for this implementation.
