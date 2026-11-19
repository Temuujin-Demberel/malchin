import {$,createSignal,createEffect,createRouter} from './framework/index.js';
import {products,categories} from './app/catalog.js';
import {catalogPage,detailPage,ordersPage,registrationPage,missingPage} from './app/pages.js';
import './components/search.js';
import './components/product-list.js';

// Only small, non-sensitive local state is persisted. The approved home is static markup.
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
const initialFavorites=read('malchin:favorites',[]),initialDrafts=read('malchin:drafts',[]);
const [favorites,setFavorites]=createSignal(Array.isArray(initialFavorites)?initialFavorites.filter(id=>products.some(p=>p.id===id)):[]);
const [drafts,setDrafts]=createSignal(Array.isArray(initialDrafts)?initialDrafts.filter(d=>d&&typeof d.id==='string'&&products.some(p=>p.id===d.productId)&&['pickup','delivery'].includes(d.delivery)):[]);
const router=createRouter({'/':'home','/products':'catalog','/products/:id':'product','/saved':'saved','/orders':'orders','/sell':'seller','/how-it-works':'instructions'});
const landing=document.querySelector('#landing-page'),shell=document.querySelector('#page-shell'),target=document.querySelector('#page-content'),footer=document.querySelector('.footer');
const header=landing.querySelector('header').cloneNode(true);header.id='page-header';shell.prepend(header);footer.before(shell);
const controller=new AbortController(),disposers=[];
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
 const id=products[index].id;
 for(const button of card.querySelectorAll('.product-photo,.product-title,.details-link'))on(button,'click',()=>router.navigate('/products/'+id));
 on(card.querySelector('.favorite'),'click',()=>api.favorite(id,!favorites().includes(id)));
});
const homeTabs=[...landing.querySelectorAll('.filter-tabs button')],homeCategories=['all','cow','sheep','horse','dairy'];
homeTabs.forEach((button,index)=>on(button,'click',()=>{
 homeTabs.forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active))});
 homeCards.forEach((card,i)=>{card.hidden=homeCategories[index]!=='all'&&products[i].category!==homeCategories[index]});
}));
function closeMenus(){for(const nav of document.querySelectorAll('.main-nav'))nav.classList.remove('is-open');for(const menu of document.querySelectorAll('.mobile-menu'))menu.setAttribute('aria-expanded','false')}
for(const head of [landing.querySelector('header'),header]){
 const menu=head.querySelector('.mobile-menu'),nav=head.querySelector('nav');
 on(menu,'click',()=>{const open=nav.classList.toggle('is-open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Цэс хаах':'Цэс нээх')});
 on(nav,'click',event=>{if(event.target.closest('a'))closeMenus()});
}
on(document,'keydown',event=>{if(event.key==='Escape')closeMenus()});
disposers.push(createEffect(()=>{const ids=favorites();homeCards.forEach((card,i)=>{const button=card.querySelector('.favorite'),liked=ids.includes(products[i].id);button.classList.toggle('is-liked',liked);button.setAttribute('aria-pressed',String(liked));button.setAttribute('aria-label',liked?'Хадгалснаас хасах':'Хадгалах');button.querySelector('svg').setAttribute('fill',liked?'currentColor':'none')})}));
let previousPath,view={};
disposers.push(createEffect(()=>{
 const route=router.route(),ids=favorites();drafts();if(!route)return;
 const home=['home','instructions'].includes(route.name),changed=previousPath!==route.path;
 landing.hidden=!home;shell.hidden=home;
 if(changed){
  view.dispose?.();target.replaceChildren();view={};closeMenus();
  if(route.name==='catalog'||route.name==='saved')view=catalogPage(target,api,route.name==='saved');
  else if(route.name==='product')view=detailPage(target,api,route.params.id);
  else if(route.name==='orders')view=ordersPage(target,api);
  else if(route.name==='seller')view=registrationPage(target);
  else if(!home)view=missingPage(target);
  const initial=previousPath===undefined;previousPath=route.path;
  requestAnimationFrame(()=>{if(home){if(route.name==='instructions')document.querySelector('#how-it-works').scrollIntoView();else if(!initial)window.scrollTo(0,0)}else{window.scrollTo(0,0);if(!initial)target.focus({preventScroll:true})}});
 }
 view.update?.(route,ids);
 if(focusSearch){focusSearch=false;requestAnimationFrame(()=>target.querySelector('mc-search')?.focus())}
 const titles={catalog:'Бүтээгдэхүүн',saved:'Хадгалсан',orders:'Миний захиалга',seller:'Малчнаар бүртгүүлэх',product:products.find(p=>String(p.id)===route.params.id)?.title||'Бүтээгдэхүүн олдсонгүй','not-found':'Хуудас олдсонгүй'};
 document.title=home?'МАЛЧИН — Монгол нутгийн шим':`${titles[route.name]} · МАЛЧИН`;
 for(const navLink of header.querySelectorAll('nav a')){if(navLink.getAttribute('href')==='#'+route.path)navLink.setAttribute('aria-current','page');else navLink.removeAttribute('aria-current')}
}));
if(import.meta.hot)import.meta.hot.dispose(()=>{controller.abort();view.dispose?.();disposers.forEach(stop=>stop());router.dispose();header.remove()});
