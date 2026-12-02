import {categories,searchProducts} from './data.js';

/** URL state must obey the same rules as the visible form controls. */
export function normalizeCatalogQuery(query,items){
 const params=new URLSearchParams(query);
 const category=params.get('category');
 if(!categories.some(c=>c.id===category&&c.id!=='all'))params.delete('category');
 if(!items.some(p=>p.location===params.get('location')))params.delete('location');
 if(!['price-asc','price-desc'].includes(params.get('sort')))params.delete('sort');
 const max=params.get('max');
 if(max!==null){
  if(!/^\d+$/.test(max)||!Number.isSafeInteger(Number(max)))params.delete('max');
  else params.set('max',String(Number(max)));
 }
 const q=(params.get('q')||'').slice(0,120);
 if(q)params.set('q',q);else params.delete('q');
 return params;
}

export function filterCatalog(items,query){
 const category=query.get('category'),location=query.get('location'),max=query.get('max');
 const matches=searchProducts(query.get('q')||'',items).filter(p=>(!category||p.category===category)&&(!location||p.location===location)&&(max===null||p.price<=Number(max)));
 const direction=query.get('sort')==='price-desc'?-1:1;
 if(query.has('sort'))matches.sort((a,b)=>direction*(a.price-b.price)||a.id-b.id);
 return matches;
}
