# Approved marketplace design

The meat/dairy banners and featured product cards now match the approved cream/red design. Both banners retain “МАЛЧНААС ШУУД”; the product cards have no “Малчнаас шууд” badges. The existing hero, product data, category filtering, saved items, search and modal behavior remain intact. A new “Бүгдийг үзэх” button resets category, search and saved-only filters together.

This repository is the existing React/Vite design prototype. It has no Next.js or Supabase implementation; none was added or replaced.

## Preview and apply

The changes are on `codex/approved-marketplace-design`. Review the branch against `main`, then merge it to apply the design to the default branch.

For a local preview, open the repository folder and run:

```sh
npm ci
npm run dev
```

`preview.html` is the updated visual-only snapshot and can be opened directly. Use the running React app for functional buttons and filters. `npm run build` validates TypeScript and builds the site.

## Verification

- Production TypeScript/Vite build passed.
- Browser checks at 320, 390, 768, 1024 and 1600 pixels: no horizontal page overflow.
- Both banner labels retained; no product card labels.
- Category selection, empty state/reset, favorites, saved navigation, search, details, dairy banner and mobile menu passed.
- “Бүгдийг үзэх” restores all four original sample products.
- No browser runtime errors during these checks.

## Assets

The six new WebP files in `public/images/marketplace/` were created with the built-in image generation tool from the approved mockup, then encoded as WebP (about 1.2 MB total). Existing source images remain untouched. The banner prompts requested the reference's red/beige photographic backgrounds with empty left-side space for HTML text. The four product prompts requested individual beef, lamb, horse-meat and aaruul photographs with no text, badges, hearts or embedded UI. They remain illustrative prototype images; the existing prototype notice remains visible.

Styles live in `src/marketplace.css`, scoped under `.marketplace-content`. The corresponding `preview-marketplace.css` supplies the same design to the static snapshot. No application dependencies changed.
