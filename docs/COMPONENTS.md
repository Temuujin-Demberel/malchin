# Component contracts

Custom elements use the platform's correctly spelled **`attributeChangedCallback`** plus `observedAttributes`. Primitive reflected attributes and richer JavaScript properties serve different purposes. Properties assigned before element upgrade are replayed on connection.

| Element | DOM | Attributes | Properties | Events (`detail`) |
| --- | --- | --- | --- | --- |
| `mc-product-card` | Shadow | `favorite`, `compact` | `product`, `favorite`, `compact` | `product-open {id}`, `favorite-change {id,favorite}` |
| `mc-product-list` | Light | `layout="grid\|list"` | `products`, `favorites`, `layout` | `filters-reset {}`; card events bubble through |
| `mc-category-tabs` | Light | `value` | `items`, `value` | `category-change {value}` |
| `mc-search` | Shadow | `value`, `placeholder`, `limit` | `items`, `value`, `placeholder`, `limit` | `query-change {value}`, `suggestion-select {id,value}`, `search-submit {value}` |
| `mc-dialog` | Shadow + slot | `open`, `label` | `open`, `label` | `dialog-close {}` |

All custom events bubble and cross the shadow boundary (`composed: true`). Favorite events are requests; the app owns the selected IDs and sends the resulting favorite property back to each card. The list keys cards by product ID rather than rebuilding the entire list when a favorite changes.

```js
const card = document.querySelector('mc-product-card');
card.product = { id: 1, title: 'Үхрийн мах', price: 10000,
  image: '/images/marketplace/product-beef.webp', location: 'Хөвсгөл',
  seller: 'Бат', initials: 'Б', weight: '1 кг' };
card.setAttribute('favorite', '');  // triggers attributeChangedCallback
card.compact = true;               // reflected boolean property
card.addEventListener('favorite-change', event => console.log(event.detail));
```

## Styling boundary

```css
/* Shadow DOM: this cannot select the internal title button. */
mc-product-card .title { color: magenta; }
/* Intentional styling APIs: */
mc-product-card { --product-card-bg: var(--color-green-0); }
mc-product-card::part(price) { font-weight: 800; }
/* Light DOM: outside CSS affects the list and tabs. */
mc-product-list .product-grid { gap: var(--space-8); }
mc-category-tabs .filter-tabs button { border-radius: var(--radius-2); }
```

Card parts: `card`, `title`, `price`, `favorite`. Dialog part: `panel`. CSS custom properties inherit through shadow boundaries; ordinary page selectors do not. Slotted dialog content stays in light DOM and accepts the app's styles. Open `/components.html` to try both behaviors, attributes, properties, custom events, hooks and signals.

## Search behavior

Every committed input event updates the shared query and the visible product list. Matching is case-insensitive, Unicode-normalized, and includes product title, seller and location. Multiple words must all match. The popup contains up to six product names by default. Arrow keys select an option; Enter selects it or submits the typed query; Escape closes suggestions; Tab dismisses the popup normally. Composition events avoid premature changes while entering text with an IME. Input focus and caret survive result updates. User text is never inserted as HTML.

The Catalog module loads D1 data through its abortable API adapter. Search then matches that browser snapshot synchronously through a shared pure matching utility. Generic components do not import feature state. If search later moves to the server, add cancellation and server-side result limits.

References: [MDN custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements), [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).
