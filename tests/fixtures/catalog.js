/** Local sample adapter. Replace the adapter with a real API; never ship service keys. */
export const categories = [
  {id:'all',title:'Бүгд'}, {id:'cow',title:'Үхэр'}, {id:'sheep',title:'Хонь'},
  {id:'goat',title:'Ямаа'}, {id:'horse',title:'Адуу'}, {id:'camel',title:'Тэмээ'}, {id:'dairy',title:'Цагаан идээ'},
];
export const products = [
  {id:1,title:'Үхрийн мах (бүтэн)',price:2800000,weight:'450–500 кг',location:'Хөвсгөл',category:'cow',image:'/images/marketplace/product-beef.webp',seller:'Бат-Эрдэнэ',initials:'БЭ',note:'Малчны өөрийн үхэр · Бүтнээр авах боломжтой'},
  {id:2,title:'Хонины мах (хагас)',price:950000,weight:'120–150 кг',location:'Архангай',category:'sheep',image:'/images/marketplace/product-lamb.webp',seller:'Ганболд',initials:'ГБ',note:'Малчны өөрийн мал · Хагас сонголттой'},
  {id:3,title:'Адууны мах (хагас)',price:1600000,weight:'250–300 кг',location:'Төв',category:'horse',image:'/images/marketplace/product-horse.webp',seller:'Энхтөр',initials:'ЭТ',note:'Малчны өөрийн мал · Өвлийн идэш'},
  {id:4,title:'Ааруул (цагаан)',price:25000,weight:'1 кг',location:'Баянхонгор',category:'dairy',image:'/images/marketplace/product-aaruul.webp',seller:'Саранзаяа',initials:'СЗ',note:'Сүү, цагаан идээ · Загвар бүтээгдэхүүн'},
];
export const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('mn').trim().replace(/\s+/g,' ');
export function searchProducts(query, items = products) {
  const words = normalize(query).split(' ').filter(Boolean);
  return items.filter(item => words.every(word => normalize(`${item.title} ${item.seller} ${item.location}`).includes(word)));
}
export const money = value => `${new Intl.NumberFormat('en-US').format(value)} ₮`;
