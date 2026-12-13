export class HTTPError extends Error { constructor(status, code) { super(code); this.status = status } }
export function fail(status, code) { throw new HTTPError(status, code) }
export async function body(request, allowed) {
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) fail(415, 'json_required');
    const reader = request.body?.getReader(); if (!reader) fail(400, 'invalid_body');
    const chunks = []; let size = 0;
    try { while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 16384) { await reader.cancel(); fail(413, 'body_too_large') } chunks.push(value) } } finally { reader.releaseLock() }
    const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
    let data; try { data = JSON.parse(new TextDecoder().decode(bytes)) } catch { fail(400, 'invalid_body') }
    if (!data || Array.isArray(data) || typeof data !== 'object' || Object.keys(data).some(k => !allowed.includes(k))) fail(400, 'invalid_body');
    return data;
}
export function string(value, min = 1, max = 180) { if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(400, 'invalid_fields'); return value.trim() }
export function integer(value, min = 0, max = 1000000000) { if (!Number.isSafeInteger(value) || value < min || value > max) fail(400, 'invalid_fields'); return value }
export function choice(value, values) { if (!values.includes(value)) fail(400, 'invalid_fields'); return value }
export function email(value) { const result = string(value, 3, 254).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) fail(400, 'invalid_fields'); return result }
export function pageCursor(request) { const value = new URL(request.url).searchParams.get('cursor') ?? '0'; if (!/^\d+$/.test(value)) fail(400, 'invalid_pagination'); return integer(Number(value), 0, 1000000) }
export function pageResult(key, rows, cursor) { return { [key]: rows.slice(0, 100), nextCursor: rows.length > 100 ? cursor + 100 : null } }
