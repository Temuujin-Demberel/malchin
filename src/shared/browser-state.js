import { createSignal, createEffect } from '../framework/index.js';
/** Infrastructure only: each module supplies its own key and validation rules. */
export function createPersistedList(key, valid, options = {}) {
    let storage; try { storage = options.storage ?? globalThis.localStorage } catch {/* Access itself may be blocked. */ }
    let initial = [];
    try { const value = JSON.parse(storage?.getItem(key) ?? '[]'); if (Array.isArray(value)) initial = value.filter(valid) } catch {/* Storage may be unavailable or corrupt. */ }
    const [get, set] = createSignal(initial);
    const dispose = createEffect(() => { const items = get(); try { storage?.setItem(key, JSON.stringify(items)) } catch {/* Keep the current session usable. */ } });
    return { get, set, dispose };
}
