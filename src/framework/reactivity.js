/** Small dependency graph: effects subscribe only to signals read on their last run. */
let observer = null;
const queue = new Set();
let scheduled = false;
export function schedule(job) {
  queue.add(job);
  if (!scheduled) { scheduled = true; queueMicrotask(flush); }
}
export function flush() {
  try {
    let passes = 0;
    while (queue.size) {
      if (++passes > 100) { queue.clear(); throw new Error('Reactive cycle: an effect keeps updating its own dependency'); }
      const jobs = [...queue]; queue.clear();
      for (const job of jobs) job();
    }
  } finally { scheduled = false; }
}
export function createSignal(initial) {
  let value = initial;
  const subscribers = new Set();
  const read = () => {
    if (observer) { subscribers.add(observer); observer.dependencies.add(subscribers); }
    return value;
  };
  const write = next => {
    const resolved = typeof next === 'function' ? next(value) : next;
    if (!Object.is(value, resolved)) {
      value = resolved;
      for (const effect of subscribers) schedule(effect.run);
    }
    return value;
  };
  return [read, write];
}
export function untrack(fn) {
  const previous = observer; observer = null;
  try { return fn(); } finally { observer = previous; }
}
export function createEffect(fn) {
  const effect = { dependencies: new Set(), disposed: false, cleanup: undefined, run: null };
  const clear = () => {
    for (const dependency of effect.dependencies) dependency.delete(effect);
    effect.dependencies.clear();
    if (typeof effect.cleanup === 'function') untrack(effect.cleanup);
    effect.cleanup = undefined;
  };
  effect.run = () => {
    if (effect.disposed) return;
    clear();
    const previous = observer; observer = effect;
    try { effect.cleanup = fn(); } finally { observer = previous; }
  };
  effect.run();
  return () => { effect.disposed = true; queue.delete(effect.run); clear(); };
}
