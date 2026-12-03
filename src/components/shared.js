const sheets = new Map();
export function styleShadow(root, css) {
  if ('adoptedStyleSheets' in root && 'replaceSync' in CSSStyleSheet.prototype) {
    if (!sheets.has(css)) { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); sheets.set(css, sheet); }
    root.adoptedStyleSheets = [sheets.get(css)];
  } else { const style = document.createElement('style'); style.textContent = css; root.prepend(style); }
}
export const baseCSS = `:host{font:var(--weight-regular) var(--size-txt-1)/var(--line-normal) var(--font-body);color:var(--color-txt-default);overflow-wrap:anywhere}*{box-sizing:border-box}button,input,select,textarea{font:inherit}button{cursor:pointer}button:focus-visible,a:focus-visible,input:focus-visible{outline:var(--focus-ring);outline-offset:var(--focus-offset)}[hidden]{display:none!important}`;
export const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.6c0 4.3-8.8 10.2-8.8 10.2S3.2 12.9 3.2 8.6a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z"/></svg>';
export const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
