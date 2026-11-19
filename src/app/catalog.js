/** Public catalog adapter. D1 stays behind the Worker; there is no production sample fallback. */
export const categories=[
 {id:'all',title:'Бүгд'},{id:'cow',title:'Үхэр'},{id:'sheep',title:'Хонь'},
 {id:'goat',title:'Ямаа'},{id:'horse',title:'Адуу'},{id:'camel',title:'Тэмээ'},{id:'dairy',title:'Цагаан идээ'},
];
// Keep one array identity for existing Web Component consumers. Publish only complete loads.
export const products=[];
export const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('mn').trim().replace(/\s+/g,' ');
export function searchProducts(query,items=products){const words=normalize(query).split(' ').filter(Boolean);return items.filter(item=>words.every(word=>normalize(`${item.title} ${item.seller} ${item.location}`).includes(word)))}
export const money=value=>`${new Intl.NumberFormat('en-US').format(value)} ₮`;
function validProduct(p){return p&&Number.isSafeInteger(p.id)&&p.id>0&&Number.isSafeInteger(p.price)&&p.price>=0&&['title','weight','location','category','image','seller','initials','note'].every(key=>typeof p[key]==='string')&&categories.some(c=>c.id===p.category&&c.id!=='all')&&p.image.startsWith('/images/')&&!p.image.includes('..')}

export async function loadCatalog({signal,fetcher=fetch}={}){
 const rows=[],seen=new Set();let cursor=0;
 do{
  const response=await fetcher(`/api/products?limit=100&cursor=${cursor}`,{signal,headers:{Accept:'application/json'},cache:'no-store'});
  if(!response.ok)throw new Error('catalog_unavailable');
  const data=await response.json();
  if(!Array.isArray(data.products)||data.products.length>100||data.products.some(p=>!validProduct(p)))throw new Error('invalid_catalog');
  for(const p of data.products){if(seen.has(p.id)||p.id<=cursor)throw new Error('invalid_catalog');seen.add(p.id);rows.push(p)}
  if(rows.length>2000)throw new Error('catalog_too_large');
  const next=data.nextCursor;
  if(next!==null&&(!Number.isSafeInteger(next)||next<=cursor||next!==data.products.at(-1)?.id))throw new Error('invalid_cursor');
  cursor=next;
 }while(cursor!==null);
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 products.splice(0,products.length,...rows);return products;
}
