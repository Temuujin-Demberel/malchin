import { define, emit, upgradeProperties } from '../framework/index.js';
import { styleShadow, baseCSS } from './shared.js';
/** Native dialog supplies focus trapping, background inertness and Escape behavior. */
export class Dialog extends HTMLElement {
  static observedAttributes = ['open', 'label'];
  #opener; #syncing = false;
  constructor() {
    super(); const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = '<dialog part="panel"><button class="close" aria-label="Хаах" autofocus>×</button><slot></slot></dialog>';
    styleShadow(root, baseCSS + `:host{display:contents}dialog{border:var(--border-0);padding:0;border-radius:var(--dialog-radius);background:var(--dialog-bg);color:var(--color-txt-default);width:min(var(--dialog-width),calc(100vw - 32px));max-height:90dvh;overflow:auto;box-shadow:var(--shadow-lg)}dialog::backdrop{background:#21151294}.close{position:absolute;right:var(--space-3);top:var(--space-3);z-index:1;display:grid;place-items:center;border:0;width:44px;height:44px;border-radius:var(--radius-9);background:var(--color-bg-light);color:var(--color-txt-default);font-size:var(--font-size-2xl)}`);
    const dialog = root.querySelector('dialog');
    root.querySelector('.close').addEventListener('click', () => this.close());
    dialog.addEventListener('cancel', event => { event.preventDefault(); this.close() });
    dialog.addEventListener('click', event => { if (event.target !== dialog) return; const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) this.close() });
  }
  connectedCallback() { upgradeProperties(this, ['open', 'label']); this.#sync() }
  disconnectedCallback() { this.shadowRoot.querySelector('dialog').close() }
  get open() { return this.hasAttribute('open') } set open(value) { this.toggleAttribute('open', Boolean(value)) }
  get label() { return this.getAttribute('label') || 'Мэдээлэл' } set label(value) { this.setAttribute('label', value) }
  attributeChangedCallback() { if (this.isConnected) this.#sync() }
  close() { this.open = false; emit(this, 'dialog-close', {}); if (this.#opener?.isConnected) this.#opener.focus() }
  #sync() {
    if (this.#syncing) return; this.#syncing = true;
    const dialog = this.shadowRoot.querySelector('dialog'); dialog.setAttribute('aria-label', this.label);
    if (this.open && !dialog.open) { this.#opener = document.activeElement; dialog.showModal() }
    else if (!this.open && dialog.open) dialog.close(); this.#syncing = false;
  }
}
define('mc-dialog', Dialog);
