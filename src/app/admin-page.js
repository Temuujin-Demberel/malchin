import { el } from '../framework/index.js';
import { heading, link } from '../shared/ui/page.js';
import { apiRequest, apiCollection } from '../shared/client/api.js';
import { feedback } from '../shared/ui/forms.js';
export function adminPage(target) {
    const controller = new AbortController(), signal = controller.signal, host = el('div', { class: 'management-list' }), status = feedback(); target.append(heading('Удирдлага', 'Малчны хүсэлт, зарын хяналт.'), host, status);
    async function load() {
        try {
            const { applications } = await apiCollection('/api/admin/seller-applications', 'applications', { signal }), { listings } = await apiCollection('/api/admin/listings', 'listings', { signal }); if (signal.aborted) return;
            host.replaceChildren(link('Захиалгын хяналт', '/admin/orders', 'btn btn-outline'), el('h2', { text: 'Малчны хүсэлтүүд' }));
            for (const a of applications) { const note = el('input', { 'aria-label': 'Шийдвэрийн тайлбар', maxlength: 1000, placeholder: 'Шийдвэрийн тайлбар' }); host.append(el('article', { class: 'surface-panel' }, el('h3', { text: a.name }), el('p', { text: `${a.province} · ${a.district} · ${a.phone}` }), el('p', { text: { pending: 'Хүлээгдэж байна', approved: 'Зөвшөөрсөн', rejected: 'Татгалзсан' }[a.status] }), ...(a.status === 'pending' ? [note, el('div', { class: 'page-actions' }, ['approved', 'rejected'].map(decision => el('button', { class: 'btn btn-outline', text: decision === 'approved' ? 'Зөвшөөрөх' : 'Татгалзах', onclick: () => change('/api/admin/seller-applications/' + a.id, { decision, note: note.value }) })))] : []))) }
            host.append(el('h2', { text: 'Зарууд' })); for (const p of listings) host.append(el('article', { class: 'surface-panel' }, el('h3', { text: p.title }), el('p', { text: p.is_sample ? 'Жишиг зар' : 'Малчны зар' }), el('button', { class: 'btn btn-outline', text: p.moderated ? 'Хязгаарлалт цуцлах' : 'Нийтэд харагдахыг хаах', onclick: () => change('/api/admin/listings/' + p.id, { moderated: !p.moderated }) })));
        } catch (error) { if (!signal.aborted) host.replaceChildren(el('p', { role: 'alert', text: error.message }), link('Миний бүртгэл', '/account', 'btn btn-outline'), el('button', { class: 'btn btn-outline', text: 'Дахин ачаалах', onclick: load })) }
    }
    async function change(path, data) { try { await apiRequest(path, { method: 'PATCH', data, signal }); await load() } catch (error) { status.textContent = error.message } }
    load(); return { dispose: () => controller.abort() };
}
