import { define, el, emit, upgradeProperties } from '../framework/index.js';
import './product-card.js';

/** Light DOM intentionally permits page CSS. Keyed nodes survive filtering/favorites. */
export class ProductList extends HTMLElement {
  static observedAttributes = ['layout'];
  #products = []; #favorites = new Set(); #cards = new Map(); #grid; #empty;
  connectedCallback() {
    if (!this.#grid) {
      this.#grid = el('div', { class: 'product-grid' });
      this.#empty = el('div', { class: 'empty-state' }, el('h3', { text: 'Бүтээгдэхүүн олдсонгүй' }), el('p', { text: 'Хайлтаа өөрчлөх эсвэл өөр ангилал сонгоорой.' }), el('button', { class: 'btn btn-primary', text: 'Бүгдийг харах', onclick: () => emit(this, 'filters-reset', {}) }));
      this.replaceChildren(this.#grid, this.#empty);
    }
    upgradeProperties(this, ['products', 'favorites', 'layout']); this.#render(); this.attributeChangedCallback();
  }
  attributeChangedCallback() { if (this.#grid) this.#grid.classList.toggle('list-layout', this.layout === 'list'); }
  get products() { return this.#products } set products(value) { this.#products = Array.isArray(value) ? value : []; this.#render() }
  get favorites() { return new Set(this.#favorites) } set favorites(value) { this.#favorites = new Set(value); this.#render() }
  get layout() { return this.getAttribute('layout') || 'grid' } set layout(value) { this.setAttribute('layout', value === 'list' ? 'list' : 'grid') }
  #render() {
    if (!this.#grid) return;
    const ids = new Set(this.#products.map(p => p.id));
    for (const [id, card] of this.#cards) if (!ids.has(id)) { card.remove(); this.#cards.delete(id) }
    this.#products.forEach((product, index) => {
      let card = this.#cards.get(product.id);
      if (!card) { card = document.createElement('mc-product-card'); this.#cards.set(product.id, card); card.product = product }
      else if (card.product !== product) card.product = product;
      card.favorite = this.#favorites.has(product.id);
      if (this.#grid.children[index] !== card) this.#grid.insertBefore(card, this.#grid.children[index] || null);
    });
    this.#empty.hidden = this.#products.length > 0;
  }
}
define('mc-product-list', ProductList);
