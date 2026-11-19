# Design tokens

Load order: `primitives.css`, `palette.css`, `brand.css`, `semantic.css`, `components.css`, then layout styles.

The final approved landing page is intentionally frozen and still uses its original `preview*.css`. Tokens govern the new pages and reusable components. Do not alias over the landing page's original `--red`, `--cream`, `--text` or other palette variables. See `PAGES.md` for this design boundary.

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
