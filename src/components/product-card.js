import { define, emit, upgradeProperties } from '../framework/index.js';
import { catalogPrice, listingLabel, sellerLabel } from '../shared/format.js';
import { styleShadow, baseCSS, heart, arrow } from './shared.js';

export class ProductCard extends HTMLElement {
  static observedAttributes = ['favorite', 'compact'];
  #product;
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    // This template is constant. All product data is assigned with textContent/properties.
    root.innerHTML = `<article part="card"><button class="photo"><img width="640" height="337" loading="lazy" decoding="async"></button><button class="favorite" part="favorite">${heart}</button><div class="info"><span class="listing-label"></span><h3><button class="title" part="title"></button></h3><strong class="price" part="price"></strong><div class="meta"><span class="weight"></span><span class="location"></span></div><div class="seller"><span class="avatar"></span><div class="seller-copy"><span class="name"></span><small>Малчин · Загвар</small></div><button class="details">${arrow}</button></div></div></article>`;
    styleShadow(root, baseCSS + `
      :host{display:block;height:100%;min-width:0}article{position:relative;display:flex;flex-direction:column;overflow:hidden;height:100%;border:var(--product-card-border);border-radius:var(--product-card-radius);background:var(--product-card-bg);box-shadow:var(--product-card-shadow)}
      button{color:inherit}svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.photo{display:block;padding:0;border:0;width:100%;aspect-ratio:var(--product-card-image-ratio);overflow:hidden;background:var(--color-bg-default-hover)}img{display:block;width:100%;height:100%;object-fit:cover}.favorite{position:absolute;top:var(--space-3);right:var(--space-3);width:44px;height:44px;border:0;border-radius:var(--radius-9);display:grid;place-items:center;background:var(--color-bg-light);box-shadow:var(--shadow-sm)}:host([favorite]) .favorite{color:var(--color-primary)}:host([favorite]) .favorite svg{fill:currentColor}
      .info{padding:var(--product-card-padding);display:flex;flex-direction:column;flex:1}h3{margin:0 0 var(--space-2)}.title{border:0;padding:0;background:none;text-align:left;font-size:var(--product-card-title-size);font-weight:var(--weight-semibold);line-height:1.4;color:var(--color-txt-heading-1)}.listing-label{font-size:var(--size-txt-xs);color:var(--color-txt-muted);margin-bottom:var(--space-2)}.price{font-weight:var(--weight-bold);font-variant-numeric:tabular-nums;font-size:var(--product-card-price-size);color:var(--color-txt-action);margin-bottom:var(--space-2)}.meta{display:flex;flex-wrap:wrap;gap:var(--space-3);font-size:var(--size-txt-sm);color:var(--color-txt-muted);padding-bottom:var(--space-4)}.seller{display:flex;align-items:center;gap:var(--space-3);border-top:var(--border-default);padding-top:var(--space-3);margin-top:auto}.avatar{display:grid;place-items:center;width:42px;height:42px;border-radius:var(--radius-9);background:var(--color-bg-default-hover);flex:none;font-size:var(--size-txt-sm)}.seller-copy{min-width:0;flex:1}.name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--size-txt-sm)}small{font-size:var(--size-txt-xs);color:var(--color-txt-muted)}.details{display:grid;place-items:center;border:0;border-radius:var(--radius-9);flex:none;width:44px;height:44px;background:var(--color-primary-light);color:var(--color-primary)}:host([compact]) .meta{display:none}
    `);
    root.querySelector('.favorite').addEventListener('click', () => { if (this.#product) emit(this, 'favorite-change', { id: this.#product.id, favorite: !this.favorite }); });
    for (const button of root.querySelectorAll('.photo,.title,.details')) button.addEventListener('click', () => { if (this.#product) emit(this, 'product-open', { id: this.#product.id }); });
  }
  connectedCallback() { upgradeProperties(this, ['product', 'favorite', 'compact']); this.#render(); }
  attributeChangedCallback() {
    const button = this.shadowRoot.querySelector('.favorite');
    button.setAttribute('aria-pressed', String(this.favorite));
    button.setAttribute('aria-label', this.favorite ? 'Хадгалснаас хасах' : 'Хадгалах');
  }
  get product() { return this.#product; }
  set product(value) { this.#product = value; this.#render(); }
  get favorite() { return this.hasAttribute('favorite'); }
  set favorite(value) { this.toggleAttribute('favorite', Boolean(value)); }
  get compact() { return this.hasAttribute('compact'); }
  set compact(value) { this.toggleAttribute('compact', Boolean(value)); }
  #render() {
    const p = this.#product; if (!p) return;
    const root = this.shadowRoot;
    for (const [selector, text] of Object.entries({ '.title': p.title, '.price': catalogPrice(p), '.weight': p.weight, '.location': p.location, '.avatar': p.initials, '.name': p.seller })) root.querySelector(selector).textContent = text;
    root.querySelector('.seller-copy small').textContent = sellerLabel(p);
    root.querySelector('.listing-label').textContent = listingLabel(p);
    const img = root.querySelector('img'); img.alt = p.title;
    const url = new URL(p.image, location.href); if (['http:', 'https:'].includes(url.protocol)) img.src = url.href;
    for (const button of root.querySelectorAll('.photo,.details')) button.setAttribute('aria-label', `${p.title} дэлгэрэнгүй`);
    this.attributeChangedCallback();
  }
}
define('mc-product-card', ProductCard);
