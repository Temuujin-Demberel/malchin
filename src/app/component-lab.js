import { $, el, mount, useState, useEffect, createSignal, createEffect } from '../framework/index.js';
import { getProducts, categories, loadCatalog } from '../modules/catalog/client/index.js';
import '../components/product-card.js'; import '../components/category-tabs.js';
const card = document.querySelector('mc-product-card');
loadCatalog().then(() => { card.product = getProducts()[0] }).catch(() => { $('#events').text('Catalog unavailable. Start the local API with npm run dev:api.') });
document.querySelector('mc-category-tabs').items = categories;
$('#theme').on('click', () => document.body.classList.toggle('lab-theme'));
$('#favorite').on('click', () => card.toggleAttribute('favorite'));
$('#compact').on('click', () => { card.compact = !card.compact });
for (const type of ['favorite-change', 'product-open', 'category-change']) document.addEventListener(type, event => {
  $('#events').text(JSON.stringify({ type: event.type, detail: event.detail, bubbles: event.bubbles, composed: event.composed }, null, 2));
  if (type === 'favorite-change') card.favorite = event.detail.favorite;
});
const disposeCounter = mount(document.querySelector('#counter'), () => {
  const [count, setCount] = useState(0);
  useEffect(() => { document.querySelector('#counter').dataset.count = String(count) }, [count]);
  return el('button', { text: `Hook count: ${count}`, onclick: () => setCount(previous => previous + 1) });
});
const [count, setCount] = createSignal(0);
$('#signal').on('click', () => setCount(value => value + 1));
const stop = createEffect(() => $('#signal-output').text(` Signal count: ${count()}`));
if (import.meta.hot) import.meta.hot.dispose(() => { disposeCounter(); stop() });
