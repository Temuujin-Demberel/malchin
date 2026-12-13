import { define, el, emit, upgradeProperties } from '../framework/index.js';
export class CategoryTabs extends HTMLElement {
  static observedAttributes = ['value'];
  #items = [];
  connectedCallback() { upgradeProperties(this, ['items', 'value']); this.#render() }
  get items() { return this.#items } set items(value) { this.#items = Array.isArray(value) ? value : []; if (this.isConnected) this.#render() }
  get value() { return this.getAttribute('value') || 'all' } set value(value) { this.setAttribute('value', value) }
  attributeChangedCallback() { for (const button of this.querySelectorAll('button')) { const active = button.dataset.category === this.value; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)) } }
  #render() {
    this.replaceChildren(el('div', { class: 'filter-tabs', role: 'group', 'aria-label': 'Бүтээгдэхүүний ангилал' }, this.#items.map(item => el('button', { 'data-category': item.id, type: 'button', text: item.title, onclick: () => { this.value = item.id; emit(this, 'category-change', { value: item.id }) } })))); this.attributeChangedCallback();
  }
}
define('mc-category-tabs', CategoryTabs);
