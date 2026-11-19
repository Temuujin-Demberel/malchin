import {$,el,createSignal,createEffect,createRouter} from './framework/index.js';
import {products,categories,loadCatalog,money} from './app/catalog.js';
import {catalogPage,detailPage,ordersPage,registrationPage,missingPage,breadcrumb,heading} from './app/pages.js';
import './components/search.js';
import './components/product-list.js';

// Only small, non-sensitive local state is persisted. The approved home is static markup.
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
const initialFavorites=read('malchin:favorites',[]),initialDrafts=read('malchin:drafts',[]);
const [favorites,setFavorites]=createSignal(Array.isArray(initialFavorites)?initialFavorites.filter(id=>Number.isSafeInteger(id)&&id>0):[]);
const [drafts,setDrafts]=createSignal(Array.isArray(initialDrafts)?initialDrafts.filter(d=>d&&typeof d.id==='string'&&Number.isSafeInteger(d.productId)&&d.productId>0&&['pickup','delivery'].includes(d.delivery)):[]);
const router=createRouter({'/':'home','/products':'catalog','/products/:id':'product','/saved':'saved','/orders':'orders','/sell':'seller','/how-it-works':'instructions'});
const landing=document.querySelector('#landing-page'),shell=document.querySelector('#page-shell'),target=document.querySelector('#page-content'),footer=document.querySelector('.footer');
const header=landing.querySelector('header').cloneNode(true);header.id='page-header';shell.prepend(header);footer.before(shell);
const controller=new AbortController(),disposers=[];
const [catalogStatus,setCatalogStatus]=createSignal('loading');
let catalogRequest;
async function refreshCatalog(){
 catalogRequest?.abort();catalogRequest=new AbortController();const request=catalogRequest;
 setCatalogStatus('loading');
 try{await loadCatalog({signal:request.signal});if(!request.signal.aborted)setCatalogStatus('ready')}
 catch{if(!request.signal.aborted)setCatalogStatus('error')}
}
const on=(target,type,fn)=>target.addEventListener(type,fn,{signal:controller.signal});
const api={navigate:router.navigate,favorites,drafts,favorite(id,liked){setFavorites(ids=>liked?[...new Set([...ids,id])]:ids.filter(value=>value!==id))},addDraft(productId,delivery){setDrafts(items=>[...items,{id:crypto.randomUUID(),productId,delivery}])},removeDraft(id){setDrafts(items=>items.filter(item=>item.id!==id))}};
for(const [key,getter] of [['malchin:favorites',favorites],['malchin:drafts',drafts]])disposers.push(createEffect(()=>{try{localStorage.setItem(key,JSON.stringify(getter()))}catch{/* Keep the current session usable when browser storage is full/disabled. */}}));

// Existing home controls keep their appearance; navigation now opens full pages.
$('.category-card').each((button,index)=>on(button,'click',()=>router.navigate('/products?category='+categories[index+1].id)));
$('.view-all,.promo-meat .btn').on('click',()=>router.navigate('/products'),{signal:controller.signal});
$('.promo-dairy .btn').on('click',()=>router.navigate('/products?category=dairy'),{signal:controller.signal});
$('.seller-header-button,.hero-cta button,.footer-links button').on('click',()=>router.navigate('/sell'),{signal:controller.signal});
let focusSearch=false;
$('.header-search').on('click',()=>{focusSearch=true;router.navigate('/products')},{signal:controller.signal});
const homeCards=[...landing.querySelectorAll('.product-card')];
homeCards.forEach((card,index)=>{
 const id=index+1;
 for(const button of card.querySelectorAll('.product-photo,.product-title,.details-link'))on(button,'click',()=>router.navigate('/products/'+id));
 on(card.querySelector('.favorite'),'click',()=>api.favorite(id,!favorites().includes(id)));
});
const homeTabs=[...landing.querySelectorAll('.filter-tabs button')],homeCategories=['all','cow','sheep','horse','dairy'];
homeTabs.forEach((button,index)=>on(button,'click',()=>{
 homeTabs.forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active))});
 homeCards.forEach((card,i)=>{const p=products.find(p=>p.id===i+1);card.hidden=!p||(homeCategories[index]!=='all'&&p.category!==homeCategories[index])});
}));
function closeMenus(){for(const nav of document.querySelectorAll('.main-nav'))nav.classList.remove('is-open');for(const menu of document.querySelectorAll('.mobile-menu'))menu.setAttribute('aria-expanded','false')}
for(const head of [landing.querySelector('header'),header]){
 const menu=head.querySelector('.mobile-menu'),nav=head.querySelector('nav');
 on(menu,'click',()=>{const open=nav.classList.toggle('is-open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Цэс хаах':'Цэс нээх')});
 on(nav,'click',event=>{if(event.target.closest('a'))closeMenus()});
}
on(document,'keydown',event=>{if(event.key==='Escape')closeMenus()});
disposers.push(createEffect(()=>{const ids=favorites();homeCards.forEach((card,i)=>{const button=card.querySelector('.favorite'),liked=ids.includes(i+1);button.classList.toggle('is-liked',liked);button.setAttribute('aria-pressed',String(liked));button.setAttribute('aria-label',liked?'Хадгалснаас хасах':'Хадгалах');button.querySelector('svg').setAttribute('fill',liked?'currentColor':'none')})}));
// Keep the approved card markup and icons; refresh only database-backed content.
const homeGrid=landing.querySelector('.product-grid');
const homeStatus=el('div',{class:'sample-notice',role:'status',hidden:true,'data-catalog-status':''});homeGrid.before(homeStatus);
disposers.push(createEffect(()=>{
 const status=catalogStatus();homeStatus.hidden=status!=='error';homeGrid.hidden=status==='error';
 if(status==='error')homeStatus.replaceChildren(el('p',{text:'Бүтээгдэхүүн ачаалж чадсангүй. Дахин оролдоно уу.'}),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:refreshCatalog}));
 if(status!=='ready')return;
 homeCards.forEach((card,index)=>{
  const p=products.find(p=>p.id===index+1),category=homeCategories[homeTabs.findIndex(tab=>tab.classList.contains('active'))]||'all';card.hidden=!p||(category!=='all'&&p.category!==category);if(!p)return;
  for(const [selector,value] of Object.entries({'.product-title':p.title,'.price':money(p.price),'.seller-avatar':p.initials,'.seller-name>span':p.seller}))card.querySelector(selector).textContent=value;
  const image=card.querySelector('img');image.src=p.image;image.alt=p.title;
  const meta=card.querySelectorAll('.product-meta>span');
  for(const [node,value] of [[meta[0],p.weight],[meta[1],p.location]]){for(const child of [...node.childNodes])if(child.nodeType===Node.TEXT_NODE)child.remove();node.append(document.createTextNode(value))}
  for(const button of card.querySelectorAll('.product-photo,.details-link'))button.setAttribute('aria-label',p.title+' дэлгэрэнгүй');
 });
}));
let previousPath,previousViewKey,view={};
disposers.push(createEffect(()=>{
 const route=router.route(),ids=favorites(),status=catalogStatus();drafts();if(!route)return;
 const home=['home','instructions'].includes(route.name),needsCatalog=['catalog','saved','product','orders'].includes(route.name);
 const viewKey=route.path+':'+(needsCatalog?status:'static'),changed=previousViewKey!==viewKey;
 landing.hidden=!home;shell.hidden=home;
 if(changed){
  view.dispose?.();target.replaceChildren();view={};closeMenus();
  if(needsCatalog&&status!=='ready'){
   target.append(breadcrumb('Бүтээгдэхүүн'),heading(status==='error'?'Бүтээгдэхүүн ачаалж чадсангүй':'Бүтээгдэхүүн ачаалж байна…',''));
   if(status==='error')target.append(el('button',{class:'btn btn-primary',text:'Дахин ачаалах',onclick:refreshCatalog}));
   else target.append(el('p',{role:'status',text:'Түр хүлээнэ үү.'}));
  }else if(route.name==='catalog'||route.name==='saved')view=catalogPage(target,api,route.name==='saved');
  else if(route.name==='product')view=detailPage(target,api,route.params.id);
  else if(route.name==='orders')view=ordersPage(target,api);
  else if(route.name==='seller')view=registrationPage(target);
  else if(!home)view=missingPage(target);
  const initial=previousPath===undefined;previousPath=route.path;previousViewKey=viewKey;
  requestAnimationFrame(()=>{if(home){if(route.name==='instructions')document.querySelector('#how-it-works').scrollIntoView();else if(!initial)window.scrollTo(0,0)}else{window.scrollTo(0,0);if(!initial)target.focus({preventScroll:true})}});
 }
 view.update?.(route,ids);
 if(focusSearch&&status==='ready'){focusSearch=false;requestAnimationFrame(()=>target.querySelector('mc-search')?.focus())}
 const titles={catalog:'Бүтээгдэхүүн',saved:'Хадгалсан',orders:'Миний захиалга',seller:'Малчнаар бүртгүүлэх',product:products.find(p=>String(p.id)===route.params.id)?.title||'Бүтээгдэхүүн олдсонгүй','not-found':'Хуудас олдсонгүй'};
 document.title=home?'МАЛЧИН — Монгол нутгийн шим':`${titles[route.name]} · МАЛЧИН`;
 for(const navLink of header.querySelectorAll('nav a')){if(navLink.getAttribute('href')==='#'+route.path)navLink.setAttribute('aria-current','page');else navLink.removeAttribute('aria-current')}
}));
refreshCatalog();
if(import.meta.hot)import.meta.hot.dispose(()=>{catalogRequest?.abort();controller.abort();view.dispose?.();disposers.forEach(stop=>stop());router.dispose();header.remove()});
