import { el, mount, useState } from '../../../framework/index.js';
export function sellerView(target) {
  return mount(target, () => {
    const [done, setDone] = useState(false);
    const form = el('form', { class: 'seller-form', onsubmit: event => { event.preventDefault(); if (event.currentTarget.reportValidity()) setDone(true) } },
      el('label', {}, 'Таны нэр', el('input', { name: 'name', autocomplete: 'name', required: true, minlength: 2, placeholder: 'Нэрээ оруулна уу' })),
      el('label', {}, 'Утасны дугаар', el('input', { name: 'phone', type: 'tel', autocomplete: 'tel', required: true, pattern: '[0-9]{8}', title: '8 оронтой дугаар', placeholder: '99xxxxxx' })),
      el('label', {}, 'Аймаг, сум', el('input', { name: 'location', required: true, placeholder: 'Архангай, Цэнхэр' })), el('button', { class: 'btn btn-primary', type: 'submit', text: 'Үргэлжлүүлэх →' }));
    return el('div', { class: 'modal-body' }, el('p', { class: 'eyebrow', text: 'МАЛЧИН БОЛОХ' }), el('h2', { text: 'Малчнаар бүртгүүлэх' }), el('p', { text: 'Энэ маягт нь загвар. Мэдээлэл серверт илгээгдэхгүй.' }), done ? el('p', { class: 'demo-feedback', role: 'status', text: 'Маягтын шалгалт амжилттай. Бодит бүртгэл үүсгээгүй.' }) : form);
  });
}
