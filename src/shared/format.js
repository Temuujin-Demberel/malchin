/** Display formatting shared by modules and presentation components. */
export const money = value => `${new Intl.NumberFormat('en-US').format(value)} ₮`;
export const catalogPrice = p => `${p.isSample === 0 ? 'Эхлэх үнэ: ' : ''}${money(p.price)}`;
export const listingLabel = p => p.isSample === 1 ? 'Жишиг зар' : 'Бүтээгдэхүүний зар';
export const sellerLabel = p => p.sellerIsSample === 1 ? 'Малчин · Загвар' : 'Малчин';
