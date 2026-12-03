# Pages and approved-design boundary

The approved landing page is preserved in `index.html`, using the unchanged `preview.css`, `preview-homepage.css` and `preview-marketplace.css`. Its original artwork, text, spacing, cards, banners, colors and responsive rules are retained. Only navigation targets and event wiring change to open the new pages. The current approved `index.html` with application rendering disabled is the visual baseline; `preview.html` remains a historical reference. Asset URLs in the active HTML use Vite's public `/images/` paths.

New route styles are scoped to `.subpage-shell` and `.page-content` in `src/pages.css`. Tokens must not redefine the landing page's original `--red`, `--cream`, `--text` and related aliases. This prevents new component themes from changing the approved design.

| Route | Behavior |
| --- | --- |
| `#/` | Approved landing page; existing category tabs and hearts work |
| `#/products` | Full catalog with live Mongolian autocomplete, category/location/maximum-price filters and price sorting |
| `#/products/1` | Product details, seller summary, save action and fulfillment choice |
| `#/saved` | Saved products with the same search and filters; IDs persist in this browser |
| `#/orders` | Empty state or local order drafts; drafts can be removed and survive reload |
| `#/sell` | Seller form with required fields and eight-digit phone validation; valid registrations save in this browser and open `#/malchin-info` |
| `#/malchin-info` | Displays the registered seller's name, phone and location, with links to edit details or add a livestock listing |
| `#/malchin-change` | Edits seller details; only opened through the edit action on `#/malchin-info`, then saved back to the profile |
| `#/information-page` | Livestock listing details, up to five local image previews, live completeness summary and preview-only dialog; `#/sell/new` redirects here |
| `#/how-it-works` | Existing landing-page instructions |

These are full page views, not modal overlays. Browser Back/Forward, direct links and reload work. Unknown routes/products recover to the catalog. Search replaces query history while typing, and the input stays mounted to preserve focus, caret and IME composition.

The D1 database contains four seeded sample listings and public seller profiles. The client fetches them through the Worker API; see `D1.md`. Orders are explicitly local drafts, not sent to sellers. Registration validates a demonstration form and stores the profile only in this browser; it does not create an account or write personal information to the server. The catalog has a production D1 read API; accounts and orders are not connected to it. The separate Next.js/Supabase project was not modified.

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
