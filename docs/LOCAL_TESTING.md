# Test-account login

The two requested test accounts live only in `.wrangler/implementation-test-design`. They are not in the default `.wrangler/state` database or on malchin.store. Generated login credentials are in the ignored `.wrangler/.env.local-test-users` file, which Vite refuses to serve.

Run from `malchin-figma-code/`, using two terminals:

```powershell
npm run dev:api:test
```

```powershell
npm run dev
```

Open **http://127.0.0.1:5173/#/account?view=login**. Use this hostname and port exactly: `localhost`, 5174 and the direct Worker port are different origins and are rejected by the configured authentication policy. Vite now refuses a busy port instead of silently choosing 5174. If 5173 is occupied, use the existing server there or stop that project's old Vite process before restarting; do not run duplicate servers.

The `dev:api:test` command selects the existing test database, exact origin and local-only unsent SMS transport. The ordinary `dev:api` command does not select those settings. Do not point these accounts or this configuration at production. No production security checks are weakened.

For a freshly reset local database, apply migrations and build before starting:

```powershell
npm run db:migrate:local -- --persist-to .wrangler/implementation-test-design
npm run build
```

Migrating an empty database does not recreate the test users. Preserve the existing test state. Account metadata without passwords is in `.wrangler/local-test-users.json`.

## Investigation — 7 December 2026

The reported generic error could not be reproduced on the supplied 127.0.0.1:5173 URL: both stored test accounts passed real Edge login and reload checks, and API login returned 200. The running Worker used the correct test state and origin. A second Vite process was listening on 5174; requests with that origin, or localhost:5173, reproducibly returned 403 `invalid_origin`. This establishes a separate local configuration hazard, not proof that it caused the user's earlier failure.

Added strict development port selection, the explicit test-Worker command, and distinct development messages for origin mismatch, missing auth configuration and database/API failure. Account passwords, listings and orders were preserved; login checks created and revoked temporary local sessions. No production configuration was changed.
