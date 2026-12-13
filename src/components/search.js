import { define, el, emit, upgradeProperties } from '../framework/index.js';
import { matchItems } from '../shared/search.js';
const searchProducts = (query, items) => matchItems(query, items, p => `${p.title} ${p.seller} ${p.location}`);
import { styleShadow, baseCSS } from './shared.js';
let nextId = 0;

/** Accessible manual-selection combobox. Keeps the input node/focus stable on every key. */
export class SearchBox extends HTMLElement {
  static observedAttributes = ['value', 'placeholder', 'limit'];
  #items = []; #matches = []; #active = -1; #expanded = false; #composing = false; #id = `mc-search-${++nextId}`;
  constructor() {
    super(); const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<label for="${this.#id}">Бүтээгдэхүүн хайх</label><div class="field"><span aria-hidden="true">⌕</span><input id="${this.#id}" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${this.#id}-list" autocomplete="off" maxlength="120"><button class="clear" type="button" aria-label="Хайлтыг цэвэрлэх">×</button></div><ul id="${this.#id}-list" role="listbox" aria-label="Хайлтын санал" hidden></ul><p class="status" role="status" aria-live="polite"></p>`;
    styleShadow(root, baseCSS + `:host{position:relative;display:block;max-width:680px;margin-bottom:var(--space-6)}label{display:block;font-weight:var(--weight-semibold);font-size:var(--size-txt-sm);margin-bottom:var(--space-2)}.field{display:flex;align-items:center;gap:var(--space-3);background:var(--search-bg);border:var(--border-default);border-radius:var(--search-radius);padding:var(--space-2) var(--space-4)}.field>span{font-size:var(--font-size-2xl)}input{flex:1;min-width:0;height:var(--height-control);border:0;background:none;color:var(--color-txt-default);font-size:var(--size-txt-1);outline-offset:0}button.clear{border:0;background:none;color:var(--color-txt-muted);font-size:var(--font-size-2xl);min-width:44px;min-height:44px}ul{position:absolute;top:100%;left:0;right:0;z-index:var(--layer-header);list-style:none;margin:0;padding:var(--space-2);background:var(--search-bg);border:var(--border-default);border-radius:var(--search-radius);box-shadow:var(--shadow-lg);max-height:320px;overflow-y:auto}li{padding:var(--space-3);border-radius:var(--radius-2);cursor:pointer;font-size:var(--size-txt-1)}li[aria-selected=true],li:hover{background:var(--search-option-hover)}li small{display:block;font-size:var(--size-txt-xs);color:var(--color-txt-muted);margin-top:var(--space-1)}.status{min-height:1.5em;margin:var(--space-1) 0 0;font-size:var(--size-txt-xs);color:var(--color-txt-muted)}`);
    const input = root.querySelector('input');
    input.addEventListener('input', () => { if (!this.#composing) this.#input() });
    input.addEventListener('compositionstart', () => { this.#composing = true });
    input.addEventListener('compositionend', () => { this.#composing = false; this.#input() });
    input.addEventListener('focus', () => this.#suggest());
    input.addEventListener('keydown', event => this.#key(event));
    root.addEventListener('focusout', () => queueMicrotask(() => { if (!root.activeElement) this.#close() }));
    root.querySelector('.clear').addEventListener('click', () => { this.value = ''; this.#input(); input.focus() });
  }
  connectedCallback() { upgradeProperties(this, ['items', 'value', 'placeholder', 'limit']); this.attributeChangedCallback() }
  disconnectedCallback() { this.#close() }
  get items() { return this.#items } set items(value) { this.#items = Array.isArray(value) ? value : []; if (this.shadowRoot.activeElement) this.#suggest() }
  get value() { return this.getAttribute('value') || '' } set value(value) { this.setAttribute('value', String(value ?? '')) }
  get placeholder() { return this.getAttribute('placeholder') || 'Үхэр, хонь, ааруул хайх…' } set placeholder(value) { this.setAttribute('placeholder', value) }
  get limit() { return Math.min(20, Math.max(1, Number(this.getAttribute('limit')) || 6)) } set limit(value) { this.setAttribute('limit', String(value)) }
  attributeChangedCallback(name, oldValue, newValue) {
    const input = this.shadowRoot.querySelector('input'); if (input.value !== this.value) input.value = this.value;
    input.placeholder = this.placeholder;
    this.shadowRoot.querySelector('.clear').hidden = !this.value;
    if (name === 'limit' && this.#expanded) this.#suggest();
    if (name === 'value' && oldValue !== newValue && this.shadowRoot.activeElement === input) this.#suggest();
  }
  focus(options) { this.shadowRoot.querySelector('input').focus(options) }
  #input() {
    const value = this.shadowRoot.querySelector('input').value; this.value = value; this.#active = -1; this.#suggest(); emit(this, 'query-change', { value });
  }
  #suggest() {
    this.#matches = this.value.trim() ? searchProducts(this.value, this.#items).slice(0, this.limit) : []; this.#active = -1;
    const list = this.shadowRoot.querySelector('ul');
    list.replaceChildren(...this.#matches.map((p, i) => {
      const option = el('li', { id: `${this.#id}-option-${i}`, role: 'option', 'aria-selected': 'false' }, p.title, el('small', { text: `${p.location} · ${p.seller}` }));
      // Pointerdown prevents a focusout from removing the popup before click can select it.
      option.addEventListener('pointerdown', event => event.preventDefault()); option.addEventListener('click', () => this.#select(i)); return option;
    }));
    this.#expanded = this.#matches.length > 0; list.hidden = !this.#expanded;
    const input = this.shadowRoot.querySelector('input'); input.setAttribute('aria-expanded', String(this.#expanded)); input.removeAttribute('aria-activedescendant');
    this.shadowRoot.querySelector('.status').textContent = this.value.trim() ? `${this.#matches.length} санал олдлоо` : 'Нэр, аймаг эсвэл малчны нэрээр хайна.';
  }
  #close() { this.#expanded = false; this.#active = -1; const input = this.shadowRoot.querySelector('input'); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); this.shadowRoot.querySelector('ul').hidden = true }
  #select(index) { const product = this.#matches[index]; if (!product) return; this.value = product.title; this.#close(); emit(this, 'query-change', { value: product.title }); emit(this, 'suggestion-select', { id: product.id, value: product.title }) }
  #key(event) {
    if (event.isComposing || this.#composing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); if (!this.#expanded) this.#suggest(); if (!this.#matches.length) return;
      this.#active = (this.#active + (event.key === 'ArrowDown' ? 1 : -1) + this.#matches.length) % this.#matches.length;
      const options = this.shadowRoot.querySelectorAll('[role=option]'); options.forEach((option, i) => option.setAttribute('aria-selected', String(i === this.#active)));
      this.shadowRoot.querySelector('input').setAttribute('aria-activedescendant', options[this.#active].id); options[this.#active].scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault(); if (this.#expanded && this.#active >= 0) this.#select(this.#active); else { this.#close(); emit(this, 'search-submit', { value: this.value }) }
    } else if (event.key === 'Escape' && this.#expanded) { event.preventDefault(); event.stopPropagation(); this.#close() }
    else if (event.key === 'Tab') this.#close();
  }
}
define('mc-search', SearchBox);
