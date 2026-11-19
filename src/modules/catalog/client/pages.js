import {el} from '../../../framework/index.js';
import {products,categories,searchProducts} from './data.js';
import {money} from '../../../shared/format.js';
import {link,breadcrumb,heading,notice,field,missingPage} from '../../../shared/ui/page.js';
/** Keep controls mounted while query parameters change, preserving input focus and IME. */
export function catalogPage(target,api,saved=false){
 const search=el('mc-search',{placeholder:'Бүтээгдэхүүн, малчин, байршлаар хайх…',limit:6});search.items=products;
 const category=field('Ангилал','category',categories.map(c=>[c.id,c.title]));
 const location=field('Байршил','location',[['','Бүх аймаг'],...Array.from(new Set(products.map(p=>p.location))).map(v=>[v,v])]);
 const maximum=el('label',{},'Дээд үнэ (₮)',el('input',{name:'max',type:'number',min:0,step:1,inputmode:'numeric',placeholder:'Хязгааргүй'}));
 const sort=field('Эрэмбэ','sort',[['default','Онцлох'],['price-asc','Үнэ өсөх'],['price-desc','Үнэ буурах']]);
 const filters=el('aside',{class:'filter-panel','aria-label':'Бүтээгдэхүүн шүүх'},el('h2',{text:'Шүүлтүүр'}),category,location,maximum,el('button',{class:'btn btn-outline',text:'Цэвэрлэх',onclick:()=>api.navigate(saved?'/saved':'/products')}));
 const count=el('p',{role:'status','aria-live':'polite'}),list=el('mc-product-list');let route;
 function change(key,value,replace=false){const params=new URLSearchParams(route.query);if(value&&value!=='all'&&value!=='default')params.set(key,value);else params.delete(key);api.navigate((saved?'/saved':'/products')+(params.size?'?'+params:''),{replace})}
 for(const input of filters.querySelectorAll('select,input'))input.addEventListener('change',()=>{if(input.reportValidity())change(input.name,input.value)});
 sort.querySelector('select').addEventListener('change',event=>change('sort',event.target.value));
 search.addEventListener('query-change',event=>change('q',event.detail.value,true));
 search.addEventListener('suggestion-select',event=>api.navigate('/products/'+event.detail.id));
 list.addEventListener('favorite-change',event=>api.favorite(event.detail.id,event.detail.favorite));
 list.addEventListener('product-open',event=>api.navigate('/products/'+event.detail.id));
 list.addEventListener('filters-reset',()=>api.navigate('/products'));
 target.append(breadcrumb(saved?'Хадгалсан':'Бүтээгдэхүүн'),heading(saved?'Хадгалсан бүтээгдэхүүн':'Бүтээгдэхүүн',saved?'Таны сонирхсон бүтээгдэхүүнүүд нэг дор.':'Малчдын санал болгож буй мах, сүү, цагаан идээнээс сонгоорой.'),el('div',{class:'catalog-layout'},filters,el('section',{class:'catalog-results','aria-label':'Хайлтын үр дүн'},search,el('div',{class:'catalog-toolbar'},count,sort),list,notice())));
 return {update(next,ids){
  route=next;const q=next.query.get('q')||'',cat=next.query.get('category')||'all',loc=next.query.get('location')||'',max=next.query.get('max'),order=next.query.get('sort')||'default';
  let matches=searchProducts(q).filter(p=>(cat==='all'||p.category===cat)&&(!loc||p.location===loc)&&(!max||!Number.isFinite(Number(max))||p.price<=Number(max))&&(!saved||ids.includes(p.id)));
  if(order==='price-asc')matches.sort((a,b)=>a.price-b.price);if(order==='price-desc')matches.sort((a,b)=>b.price-a.price);
  search.value=q;category.querySelector('select').value=cat;location.querySelector('select').value=loc;maximum.querySelector('input').value=max||'';sort.querySelector('select').value=order;
  list.products=matches;list.favorites=ids;count.textContent=`${matches.length} бүтээгдэхүүн${q?` · “${q}”`:''}`;
 }};
}
export function detailPage(target,api,id){
 const p=products.find(item=>String(item.id)===id);if(!p)return missingPage(target);
 const save=el('button',{class:'btn btn-outline',onclick:()=>api.favorite(p.id,!api.favorites().includes(p.id))});
 const delivery=field('Хүлээн авах хэлбэр','delivery',[['pickup','Өөрөө очиж авах'],['delivery','Хүргэлтээр авах']]);
 const specs=el('dl',{class:'detail-specs'},[['Жин / хэмжээ',p.weight],['Байршил',p.location],['Ангилал',categories.find(c=>c.id===p.category).title],['Зар','Жишиг мэдээлэл']].map(([name,value])=>el('div',{},el('dt',{text:name}),el('dd',{text:value}))));
 target.append(breadcrumb(p.title),el('div',{class:'detail-layout'},el('div',{},el('img',{class:'detail-photo',src:p.image,alt:p.title,width:760,height:690,fetchpriority:'high'}),notice()),el('section',{class:'detail-summary'},el('p',{class:'eyebrow',text:categories.find(c=>c.id===p.category).title}),el('h1',{text:p.title}),el('p',{text:p.note}),el('strong',{class:'price',text:money(p.price)}),specs,el('div',{class:'seller-profile'},el('span',{class:'avatar',text:p.initials}),el('div',{},el('strong',{text:p.seller}),el('p',{text:`Малчин · ${p.location}`}))),delivery,el('div',{class:'page-actions'},el('button',{class:'btn btn-primary',text:'Захиалгын ноорог үүсгэх →',onclick:()=>{api.addDraft(p.id,delivery.querySelector('select').value);api.navigate('/orders')}}),save),el('p',{class:'sample-notice',text:'Ноорог зөвхөн энэ хөтөчид хадгалагдана. Малчинд захиалга илгээгдэхгүй.'}))),el('div',{class:'page-actions'},link('← Бүх бүтээгдэхүүн','/products','btn btn-outline')));
 return {update(){const liked=api.favorites().includes(p.id);save.textContent=liked?'♥ Хадгалсан':'♡ Хадгалах';save.setAttribute('aria-pressed',String(liked))}};
}
