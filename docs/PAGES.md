# Pages and approved-design boundary

The active landing page is `index.html`. Phase 1 (2026-12-03) preserves its artwork and overall composition while unifying typography, refining spacing, redesigning the shared footer and clarifying demo behavior. `preview*.css` supplies homepage layout; `src/typography.css` supplies shared text styling; `src/footer.css` supplies the footer. Asset URLs use Vite's public `/images/` paths. `preview.html` is historical, not a current acceptance baseline.

Route layouts and shared responsive adjustments live in `src/pages.css`; typography uses shared tokens on all pages. The landing `--red` alias now follows the same muted brand red. The browser visual comparison uses current `index.html` with application JavaScript disabled; it checks rendering consistency, while manual desktop/mobile review checks the intentional redesign.

| Route | Behavior |
| --- | --- |
| `#/` | Approved landing page; existing category tabs and hearts work |
| `#/products` | Full catalog with live Mongolian autocomplete, category/location/maximum-price filters and price sorting |
| `#/products/1` | Product details, seller summary, save action and fulfillment choice |
| `#/saved` | Saved products with the same search and filters; IDs persist in this browser |
| `#/orders` | Empty state or local order drafts; drafts can be removed and survive reload |
| `#/sell` | Seller form with required fields, eight-digit phone validation and a focused completion message |
| `#/how-it-works` | Existing landing-page instructions |

These are full page views, not modal overlays. Browser Back/Forward, direct links and reload work. Unknown routes/products recover to the catalog. Search replaces query history while typing, and the input stays mounted to preserve focus, caret and IME composition.

The D1 database contains four seeded sample listings and public seller profiles. The client fetches them through the Worker API; see `D1.md`. Orders are explicitly local drafts, not sent to sellers. Registration validates a demonstration form without creating an account or persisting personal information. The catalog has a production D1 read API; accounts and orders are not connected to it. The separate Next.js/Supabase project was not modified.

## Run, review and apply

Changes are already applied to `D:\repos\malchin-website-source\malchin-figma-code` with D1 changes on branch `codex/d1-catalog`.

```powershell
cd D:\repos\malchin-website-source\malchin-figma-code
npm ci
npm run db:migrate:local
npm run build
npm run dev:api
# In another terminal:
npm run dev
```

Open the URL printed by Vite and use the navigation links, or append `/#/products`. For a production preview run `npm run build` then `npm run preview`. Deploy the Worker and assets together with `npm run deploy`. Hash routes require no server rewrite configuration.

Review changes in VS Code Source Control, including untracked new files. `git diff` shows edits to tracked files; `git status --short` also lists added framework, components, tokens, pages, docs and tests. Previous React entry files remain in `legacy-react/` for reference. The active runtime is plain JavaScript; Vite is only a build/dev tool.

```powershell
npm test
npm run build
# While the dev server is running:
$env:BASE_URL='http://127.0.0.1:5175'
npm run test:browser
```

Browser checks use installed Microsoft Edge on Windows. Set `BROWSER_EXECUTABLE` for another installation. Results and desktop/mobile screenshots are written to ignored `test-results/`.

Page renderers and business state belong to feature modules. See [modular-monolith architecture](ARCHITECTURE.md).
