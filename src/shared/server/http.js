/** Shared HTTP mechanics; no business tables or SQL belong here. */
export const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
function integer(value, min, max) { if (!/^\d+$/.test(value ?? '')) return null; const n = Number(value); return Number.isSafeInteger(n) && n >= min && n <= max ? n : null }
export function createReadEndpoint({ collection, singular, repository }) {
    return async (request, env) => {
        const url = new URL(request.url), path = url.pathname.replace(/\/$/, ''), base = '/api/' + collection;
        const detail = path.startsWith(base + '/') ? path.slice(base.length + 1) : null;
        if (path !== base && (detail === null || !/^\d+$/.test(detail))) return null;
        const id = detail === null ? null : integer(detail, 1, Number.MAX_SAFE_INTEGER);
        if (detail !== null && id === null) return json({ error: 'invalid_id' }, 400);
        const limit = integer(url.searchParams.get('limit') ?? '100', 1, 100), cursor = integer(url.searchParams.get('cursor') ?? '0', 0, Number.MAX_SAFE_INTEGER);
        if (detail === null && (limit === null || cursor === null)) return json({ error: 'invalid_pagination' }, 400);
        if (!env.DB) return json({ error: 'catalog_unavailable' }, 503);
        try {
            const store = repository(env.DB); let result;
            if (detail !== null) { const row = await store.get(id); if (!row) return json({ error: 'not_found' }, 404); result = { [singular]: row } }
            else { const results = await store.list({ cursor, limit: limit + 1 }), rows = results.slice(0, limit); result = { [collection]: rows, nextCursor: results.length > limit ? rows.at(-1).id : null } }
            return request.method === 'HEAD' ? new Response(null, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }) : json(result);
        } catch (error) { console.error('D1 read failed', { module: collection, name: error.name }); return json({ error: 'catalog_unavailable' }, 503) }
    };
}
