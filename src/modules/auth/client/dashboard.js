import { el } from '../../../framework/index.js';
import { link } from '../../../shared/ui/page.js';
import { workspaceHeading } from '../../../shared/ui/workspace.js';

export function accountDashboard(host, user, { logout, application, applicationUnavailable = false } = {}) {
    const tile = (title, description, url, number) => el('a', { class: 'account-action-card', href: '#' + url }, el('span', { class: 'action-card-index', 'aria-hidden': 'true', text: number }), el('h2', { text: title }), el('p', { text: description }), el('span', { class: 'action-card-arrow', 'aria-hidden': 'true', text: '→' }));
    const actions = el('div', { class: 'account-action-grid' });
    if (user.canSell) actions.append(tile('Миний зарууд', 'Бүтээгдэхүүн, үнэ, үлдэгдлээ удирдах.', '/seller/listings', '01'), tile('Ирсэн захиалга', 'Худалдан авагчдын хүсэлтийг шийдвэрлэх.', '/seller/orders', '02'));
    actions.append(tile('Миний захиалга', 'Худалдан авалтын хүсэлт, төлөвөө харах.', '/orders', user.canSell ? '03' : '01'), tile('Хадгалсан бүтээгдэхүүн', 'Дараа үзэхээр сонгосон бүтээгдэхүүнүүд.', '/saved', user.canSell ? '04' : '02'));
    const profile = el('section', { class: 'profile-card' }, el('span', { class: 'profile-avatar', 'aria-hidden': 'true', text: (user.firstName || user.name).slice(0, 1) }), el('div', {}, el('span', { class: 'status-pill', text: user.role === 'admin' ? 'Администратор' : user.canSell ? 'Борлуулагч' : 'Худалдан авагч' }), el('h2', { text: user.name }), el('p', { text: user.phone || user.email })), el('span', { class: 'verification-badge', text: user.phone ? 'Утас баталгаажсан' : 'Имэйл баталгаажсан' }));
    host.replaceChildren(workspaceHeading('Миний бүртгэл', 'Сайн байна уу, ' + (user.firstName || user.name) + '.', [logout]), profile, actions);
    if (applicationUnavailable) host.append(el('section', { class: 'seller-invitation' }, el('p', { text: 'Малчны хүсэлтийн төлөв ачаалагдсангүй.' }), link('Хүсэлт шалгах', '/account?view=onboarding', 'btn btn-outline')));
    if (!user.canSell && !applicationUnavailable) { const pending = application?.status === 'pending', rejected = application?.status === 'rejected'; host.append(el('section', { class: 'seller-invitation' }, el('div', {}, el('h2', { text: pending ? 'Малчны хүсэлт шалгагдаж байна' : rejected ? 'Малчны хүсэлтээ шинэчлэх' : 'Өөрийн бүтээгдэхүүнээ борлуулах уу?' }), el('p', { text: pending ? 'Шийдвэрийг энэ хэсгээс шалгаарай.' : rejected ? 'Хүсэлтийн тайлбарыг шалгаад мэдээллээ шинэчилнэ үү.' : 'Одоо байгаа бүртгэлээрээ малчны хүсэлт гаргаарай.' })), link(pending || rejected ? 'Хүсэлт харах' : 'Малчны бүртгэл', '/account?view=onboarding', 'btn btn-outline'))) }
    if (user.role === 'admin') host.append(link('Удирдлага', '/admin', 'btn btn-outline'));
}
