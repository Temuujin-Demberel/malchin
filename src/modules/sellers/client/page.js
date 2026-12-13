import { el } from '../../../framework/index.js';
import { field, link } from '../../../shared/ui/page.js';
import { input, feedback, formAction } from '../../../shared/ui/forms.js';
import { apiRequest } from '../../../shared/client/api.js';
// The account flow mounts this step. All writes still require server-side verification.
export function onboardingPanel(target, { categories, user, onSubmitted, onApproved }) {
    const controller = new AbortController(), signal = controller.signal, host = el('div', { class: 'seller-onboarding' });
    target.append(host);
    function panel(...children) { host.replaceChildren(...children) }
    async function load() {
        panel(el('p', { role: 'status', text: 'Ачаалж байна…' }));
        try {
            const { application, seller } = await apiRequest('/api/seller-applications/me', { signal }); if (signal.aborted) return; panel();
            if (seller && onApproved) { onSubmitted?.(); onApproved(); return }
            if (application) { host.append(el('div', { class: 'application-status', role: 'status', tabindex: -1 }, el('span', { class: 'status-pill', text: application.status === 'pending' ? 'Шалгаж байна' : 'Хүсэлтийн төлөв' }), el('h2', { text: { pending: 'Хүсэлт хүлээн авлаа', approved: seller ? 'Малчны эрх нээгдсэн' : 'Борлуулах эрх идэвхгүй байна', rejected: 'Хүсэлт зөвшөөрөгдөөгүй' }[application.status] }), el('p', { text: application.status === 'pending' ? 'Таны мэдээлэл хадгалагдсан. Шалгалт дууссаны дараа зар нийтлэх эрх нээгдэнэ. Дахин хүсэлт илгээх шаардлагагүй.' : application.status === 'rejected' ? application.review_note || 'Мэдээллээ шалгаад хүсэлтээ дахин илгээнэ үү.' : seller ? 'Та бүтээгдэхүүнээ нийтэлж, захиалга хүлээн авах боломжтой.' : 'Хүсэлт зөвшөөрөгдсөн боловч администратор борлуулах эрхийг шалгах шаардлагатай.' }))); if (seller) host.append(link('Миний зарууд', '/seller/listings', 'btn btn-primary')); if (application.status !== 'rejected') { onSubmitted?.(); return } }
            const status = feedback(), form = el('form', { class: 'registration-form auth-form' }, el('p', { class: 'auth-description', text: 'Утас, байршлаа бөглөж хүсэлтээ илгээнэ үү. Администратор зөвшөөрсний дараа зар нийтлэх эрх нээгдэнэ.' }), input('Овог', 'lastName', { autocomplete: 'family-name', maxlength: 49, value: application?.last_name ?? user.lastName ?? '' }), input('Нэр', 'firstName', { autocomplete: 'given-name', maxlength: 49, value: application?.first_name ?? user.firstName ?? '' }), input('Утасны дугаар', 'phone', { type: 'tel', autocomplete: 'tel', pattern: '[0-9]{8}', maxlength: 8, ...(user.phone ? { value: user.phone.slice(4), readonly: true } : {}) }), el('div', { class: 'form-row' }, input('Аймаг', 'province', { minlength: 2, maxlength: 100 }), input('Сум', 'district', { minlength: 2, maxlength: 100 })), field('Бүтээгдэхүүний төрөл', 'category', categories.filter(c => c.id !== 'all').map(c => [c.id, c.title])), el('p', { class: 'auth-hint', text: 'Холбоо барих мэдээллийг хүсэлт шалгахад ашиглана. Нийтэд харуулахгүй.' }), el('button', { type: 'submit', class: 'auth-button auth-primary' }, el('span', { text: 'Хүсэлт илгээх' })), status);
            formAction(form, status, async data => { await apiRequest('/api/seller-applications', { method: 'POST', data, signal }); if (!signal.aborted) { await load(); host.querySelector('[role=status]')?.focus() } }); host.append(form);
        } catch (error) { if (!signal.aborted) panel(el('p', { role: 'alert', text: error.message }), el('button', { class: 'auth-button auth-primary', text: 'Дахин ачаалах', onclick: load })) }
    } load(); return { dispose: () => controller.abort() };
}
