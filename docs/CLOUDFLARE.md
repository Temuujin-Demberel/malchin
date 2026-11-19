# Cloudflare deployment

Live site: https://malchin-website.malchin-js.workers.dev

First deployed on 18 November 2026. Worker: `malchin-website`. Version: `5fc8693e-a38f-4d4d-9322-dcd980ce732d`.

This project is plain JavaScript with Vite. Do not run `vinext init`: that tool migrates Next.js applications. Cloudflare Workers serves the existing Vite output directly using `wrangler.jsonc`.

```powershell
cd D:\repos\malchin-website-source\malchin-figma-code
npm ci
npx wrangler login
npm run deploy
```

Approve the Cloudflare login in your own browser. Never put an API token in source code or chat. `npm run deploy` builds the current project, applies pending remote D1 migrations, then deploys the API Worker and `dist/` assets to `malchin-website`. Wrangler prints the public `workers.dev` URL when deployment succeeds. No custom domain is required.

Check configuration without publishing:

```powershell
npm run deploy:check
```

The site uses hash routes (`/#/products`, `/#/saved`, etc.). These work on static hosting without server rewrites. Products and public seller profiles now use Cloudflare D1 through the Worker API. Accounts, payment processing and real order submission are not implemented. Favorites and draft orders remain local to the browser and origin; localhost data will not appear on the deployed domain.

For later updates, run `npm run deploy` again from this project. The approved landing artwork and styles are unchanged by deployment setup.

Reference: https://developers.cloudflare.com/workers/static-assets/

## Live verification — 18 November 2026

HTTPS is now working with normal browser certificate validation. The initial TLS error has resolved. The browser reports a secure context and a certificate for `malchin-js.workers.dev` issued by `YE2`.

All six public page types loaded over HTTPS and their visible images decoded successfully. The live interaction suite passed all nine groups: HTTPS/landing, search/autocomplete, filters/sort/IME, saved items, order drafts, registration validation, deep-link/error recovery, responsive navigation/layouts, and the component lab. All five additional pages fit widths 320, 390, 768, 1024 and 1440px without horizontal overflow. No JavaScript errors, failed requests or HTTP error responses were recorded. Local browser typing-to-result sample: approximately 7.2ms, not a field INP measurement.

Tests used an isolated browser context. Orders remained local drafts, and registration did not create accounts or store personal data. No application code or deployment changes were required.

```powershell
$env:BASE_URL='https://malchin-website.malchin-js.workers.dev'
node tests/production.js
node tests/live-browser.js
```

Detailed report: `test-results/live/report.json`. Desktop/mobile screenshots are in the same ignored directory.

## D1 deployment — 19 November 2026

The remote `malchin-catalog` database contains four sample products and four sample seller profiles. Migration `0001_catalog.sql` has been applied. The live API exposes public reads only; private sellers and unpublished products are excluded.

For GitHub automatic builds, keep build command `npm run build` and set deploy command to `npm run deploy:worker`. The build token must have D1 edit access for migrations. The initial schema is already applied, so the existing `npx wrangler deploy` works for this version, but does not apply future migrations. These dashboard settings were not changed by this task: the current Wrangler login cannot access the Builds API (403).

Merge the `codex/d1-catalog` branch into `main` to retain this integration in subsequent automatic deployments. See [D1 setup and maintenance](D1.md) and [verification](VERIFICATION.md).

## Modular-monolith release — 19 November 2026

Version `2dc1a231-0250-4c85-b30c-116337775dba` reorganizes the existing application into bounded feature modules. It still deploys one Worker with static assets and one D1 binding. No schema migration is required. `npm run build` now checks architectural boundaries before bundling; the Cloudflare build/deploy commands remain the same. See [architecture](ARCHITECTURE.md).
