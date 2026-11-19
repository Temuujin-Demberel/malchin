import { schedule } from './reactivity.js';

let current = null;
const changed = (a, b) => !a || !b || a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));
/** A hook scope owns state/effects. Keep hook calls unconditional, in the same order. */
export function createScope(render, commit = () => {}) {
  const scope = { slots: [], index: 0, disposed: false, mounted: false, pending: [] };
  scope.run = () => {
    if (scope.disposed) return;
    const previous = current; current = scope; scope.index = 0; scope.pending = [];
    let output;
    try { output = render(); } finally { current = previous; }
    if (scope.mounted && scope.index !== scope.slots.length) throw new Error('Hook count changed');
    commit(output); scope.mounted = true;
    for (const apply of scope.pending) apply();
  };
  scope.dispose = () => {
    if (scope.disposed) return;
    scope.disposed = true;
    for (const slot of scope.slots) if (typeof slot.cleanup === 'function') slot.cleanup();
  };
  scope.run();
  return scope;
}
function slotFor(kind, make) {
  if (!current) throw new Error(`${kind} must run inside createScope/mount`);
  const index = current.index++;
  const slot = current.slots[index] ?? (current.slots[index] = { kind, ...make(current) });
  if (slot.kind !== kind) throw new Error('Hook order changed');
  return slot;
}
export function useState(initial) {
  const slot = slotFor('useState', scope => {
    const state = { value: typeof initial === 'function' ? initial() : initial };
    state.set = next => {
      if (scope.disposed) return;
      const value = typeof next === 'function' ? next(state.value) : next;
      if (!Object.is(value, state.value)) { state.value = value; schedule(scope.run); }
    };
    return { state };
  });
  return [slot.state.value, slot.state.set];
}
export function useEffect(effect, dependencies) {
  const slot = slotFor('useEffect', () => ({ dependencies: undefined, cleanup: undefined }));
  if (changed(slot.dependencies, dependencies)) {
    current.pending.push(() => {
      if (typeof slot.cleanup === 'function') slot.cleanup();
      slot.dependencies = dependencies?.slice(); slot.cleanup = effect();
    });
  }
}
/** Mount a small leaf view, not the entire app. Disposal releases timers/listeners. */
export function mount(target, render) {
  const scope = createScope(render, node => target.replaceChildren(node));
  return () => { scope.dispose(); target.replaceChildren(); };
}
