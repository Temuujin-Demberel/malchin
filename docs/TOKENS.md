# Design tokens

Load order: `primitives.css`, `palette.css`, `brand.css`, `semantic.css`, `components.css`, then layout styles.

Phase 1 (2026-12-03) unifies typography across the live landing page, routes and Web Components. `preview*.css` retains homepage layout/artwork rules; its competing font declarations were removed. `src/typography.css` loads after layout styles and owns the shared type contract, including the landing `--red` alias. `src/footer.css` owns the redesigned footer. See `PAGES.md` for the current design boundary.

## Typography audit

- The subsequent marketplace implementation adds `src/navigation.css` as the header control owner: shared 0.9375rem (15px at default root)/700 nav type, 44px targets and deliberate muted focus outlines. `src/typography.css` owns bold CTA/label type; body text stays regular. Existing footer geometry is retained while account/seller/order links and disclaimers reflect the implemented workflows.

- `preview.css` originally set arbitrary weights (510, 650, 660, 750, 790), 8.5–12px mobile text and per-selector font families. `preview-homepage.css` and `preview-marketplace.css` repeatedly overrode sizes at 1100/850/800/600/560/360px. For example, `.seller-name small` became 10px with a 12px line height; step paragraphs became 12px; footer copyright was 11px with a browser-default line height.
- Georgia caused mixed glyph rendering on Windows: browser platform-font inspection of `Монгол Өө Үү Ёё` showed Georgia for 11 glyphs and Times New Roman for 4. The heading stack now starts with Times New Roman, which renders all 15 glyphs in one family. Body text uses Segoe UI, then Arial/sans-serif. No network font is required; other operating systems may use the declared fallback fonts and should receive their own visual check.
- Body text is 1rem with 1.6 line height; controls/labels are .875rem or larger; secondary metadata is .8125rem. Weights use 400/500/600/700 tokens. Headings use a responsive rem-based scale and 1.2 line height. Product titles use 1.125rem/1.4 and prices 1.5rem across Light and Shadow DOM.
- `src/components/shared.js` now sets the Shadow DOM base size, weight and line height explicitly. Components consume inherited CSS tokens, so global selectors do not need to pierce shadow roots. `.page-content` inputs/selects use 1rem independently of their label size.
- Header container queries allow navigation to collapse when enlarged text needs more room. The Phase 1 suite checks 200% root text sizing and 320–1440px layouts.

1. **Primitives / Үндсэн** — red/dark/light/green palettes, font families and weights, fixed/fluid text sizes, spacing scale, borders, radii, motion and shadows. `palette.css` retains the exact supporting shades from the approved design; new features should use semantic tokens instead.
2. **Brand / Бренд** — `--color-brand`, `--color-brand-light`, `--color-brand-lighter`, `--color-brand-dark`, `--color-brand-green`. `--color-primary` references the brand. The approved brand remains red, not green.
3. **Semantic / Зориулалттай** — `--color-bg-default`, hover/light/action variants, `--color-txt-heading-1`, `--color-txt-default`, `--size-txt-xs/sm/1/2/lg`, border, margin, padding and gap aliases.
4. **Component / Компонент** — card background/radius/border/shadow/padding/type/image ratio; product-list gap/columns; search and dialog styling; buttons. These are public CSS APIs.

```css
/* Global brand change: */
:root { --color-brand: var(--color-green-5); --color-brand-dark: var(--color-green-9); }
/* One component instance: */
mc-product-card.special {
  --product-card-radius: var(--radius-6);
  --product-card-padding: var(--space-8);
}
```

Geometry such as SVG viewBoxes, background crop percentages and breakpoint thresholds remains explicit: CSS custom properties cannot be used in ordinary media-query conditions. The existing screenshot-driven layout retains its geometry. Shared typography, color, surface and repeated spacing decisions are tokenized; new component styles use purpose-based aliases.
