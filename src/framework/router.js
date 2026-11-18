import { createSignal } from './reactivity.js';

/** Hash routes work on static hosting, support deep links, queries, Back and Forward. */
export function createRouter(routes, host = window) {
  const [route, setRoute] = createSignal(null);
  let disposed = false;
  function resolve() {
    if (disposed) return;
    const raw = host.location.hash.slice(1) || '/';
    const url = new URL(raw.startsWith('/') ? raw : '/', 'https://malchin.local');
    for (const [pattern, name] of Object.entries(routes)) {
      const keys = [];
      const regex = new RegExp('^' + pattern.split('/').map(part => {
        if (part.startsWith(':')) { keys.push(part.slice(1)); return '([^/]+)'; }
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('/') + '/?$');
      const match = url.pathname.match(regex);
      if (match) {
        let params;
        try { params = Object.fromEntries(keys.map((key, i) => [key, decodeURIComponent(match[i + 1])])); }
        catch { break; }
        setRoute({ name, path: url.pathname, params, query: url.searchParams }); return;
      }
    }
    setRoute({ name: 'not-found', path: url.pathname, params: {}, query: url.searchParams });
  }
  function navigate(path, { replace = false } = {}) {
    if (disposed) return;
    if (!path.startsWith('/') || path.startsWith('//')) throw new Error('Router accepts internal paths only');
    const hash = '#' + path;
    if (host.location.hash === hash) { resolve(); return; }
    if (replace) { host.history.replaceState(null, '', hash); resolve(); }
    else host.location.hash = hash;
  }
  host.addEventListener('hashchange', resolve); resolve();
  return { route, navigate, dispose() { disposed = true; host.removeEventListener('hashchange', resolve); } };
}
