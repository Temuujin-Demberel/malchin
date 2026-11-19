/** jQuery-style collection without a dependency. text() is safe for untrusted data. */
export function $(selector, root = document) {
  const nodes = typeof selector === 'string' ? [...root.querySelectorAll(selector)]
    : selector instanceof Node ? [selector] : [...selector];
  const api = {
    nodes, get: (index = 0) => nodes[index],
    each(fn) { nodes.forEach((node, i) => fn(node, i)); return api; },
    text(value) { return arguments.length ? api.each(node => { node.textContent = value; }) : nodes[0]?.textContent; },
    attr(name, value) { return arguments.length === 1 ? nodes[0]?.getAttribute(name) : api.each(node => value == null ? node.removeAttribute(name) : node.setAttribute(name, value)); },
    css(name, value) { return api.each(node => node.style.setProperty(name, value)); },
    addClass(name) { return api.each(node => node.classList.add(name)); },
    removeClass(name) { return api.each(node => node.classList.remove(name)); },
    toggleClass(name, force) { const explicit=arguments.length>1; return api.each(node => explicit?node.classList.toggle(name,force):node.classList.toggle(name)); },
    on(type, handler, options) { return api.each(node => node.addEventListener(type, handler, options)); },
    off(type, handler, options) { return api.each(node => node.removeEventListener(type, handler, options)); },
    find(query) { return $(nodes.flatMap(node => [...node.querySelectorAll(query)])); },
  };
  return api;
}
/** DOM factory: strings become text nodes, never executable HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (value != null && value !== false) node.setAttribute(key, value === true ? '' : String(value));
  }
  node.append(...children.flat(Infinity).filter(value => value != null));
  return node;
}
export const emit = (target, type, detail) => target.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
export function define(name, component) { if (!customElements.get(name)) customElements.define(name, component); }
/** Preserve properties assigned before the browser upgraded a custom element. */
export function upgradeProperties(element, names) {
  for (const name of names) if (Object.hasOwn(element, name)) {
    const value = element[name]; delete element[name]; element[name] = value;
  }
}
