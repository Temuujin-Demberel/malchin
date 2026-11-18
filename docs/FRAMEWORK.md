# Malchin JS

The framework uses standard ES modules and browser APIs, with no runtime library dependency. It is deliberately a small project framework, not a drop-in React/Solid/jQuery replacement.

## jQuery-style short API

```js
import { $, el } from './src/framework/index.js';
const controller = new AbortController();
$('.action').addClass('ready').on('click', event => {
  $('#result').text(event.currentTarget.dataset.id);
}, { signal: controller.signal });
controller.abort(); // detach listeners on teardown
const button = el('button', { text: 'Select', onclick: select });
```

Available: `get`, `each`, `text`, `attr`, `css`, `find`, `addClass`, `removeClass`, `toggleClass`, `on`, `off`. Strings passed to `el()`/`text()` become text nodes. There is intentionally no public HTML-string interpolation helper.

## React-style hooks

```js
import { mount, el, useState, useEffect } from './src/framework/index.js';
const dispose = mount(document.querySelector('#counter'), () => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount(value => value + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return el('button', { text: count, onclick: () => setCount(count + 1) });
});
dispose();
```

Hooks must be called in an invariant order inside `mount` or `createScope`. Lazy initial state and functional updates are supported. Setters are stable. Microtask batching combines repeated updates. `useEffect(fn, [])` runs after initial commit; dependencies use `Object.is`; omitting dependencies runs after every commit. Cleanup occurs before a changed effect runs and on disposal. State updates after disposal are ignored.

This is a **leaf renderer**, without a virtual DOM or React's concurrent scheduling. It replaces the mounted leaf's content on state changes. Avoid mounting typing inputs in a frequently rerendering hook view. The app's search is a stable custom element, while product/seller dialogs use hooks for their two-step flow.

## Solid-style signals

```js
import { createSignal, createEffect } from './src/framework/index.js';
const [query, setQuery] = createSignal('');
const stop = createEffect(() => console.log(query()));
setQuery('Үхэр');
stop();
```

Signals track the current effect when read. Each run removes previous subscriptions, so conditional branches stop listening to stale signals. Effects run immediately once, then batch writes into a microtask. An effect can return cleanup. `untrack(fn)` reads without subscribing; `flush()` is available for deterministic tests. A 100-pass guard reports reactive cycles. Effects must be synchronous; asynchronous work should own an AbortController and cancel it in cleanup.

## Router

```js
const router = createRouter({ '/': 'home', '/products/:id': 'detail' });
const stop = createEffect(() => console.log(router.route()));
router.navigate('/products/1');
router.navigate('/products?q=мах', { replace: true });
stop(); router.dispose();
```

Route state contains `name`, `path`, decoded `params`, and `URLSearchParams query`. Static-host-friendly hash routes support deep linking and history navigation. Unknown or malformed parameters resolve to `not-found`; external URLs are rejected. Live typing replaces the query URL so every keystroke does not add browser-history entries.
