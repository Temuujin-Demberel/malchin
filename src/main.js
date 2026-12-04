import {$,el,createEffect,createSignal,createRouter} from './framework/index.js';
import {getProducts,findProduct,categories,catalogPage,detailPage,createCatalogResource,listingsPage} from './modules/catalog/client/index.js';
import {createSavedStore,savedPage} from './modules/saved/client/index.js';
import {createOrdersStore,ordersPage,checkoutPanel,remoteOrdersPage} from './modules/orders/client/index.js';
import {registrationPage} from './modules/sellers/client/index.js';
import {accountPage} from './modules/auth/client/index.js';
import {adminPage} from './app/admin-page.js';
import {catalogPrice,listingLabel,sellerLabel} from './shared/format.js';
import {missingPage,breadcrumb,heading} from './shared/ui/page.js';
import './components/search.js';
import './components/product-list.js';

// Composition root: modules own business state; the shell owns navigation and layout.
const saved=createSavedStore(),orders=createOrdersStore(),catalog=createCatalogResource();
const {favorites}=saved,{drafts}=orders,{status:catalogStatus,refresh:refreshCatalog}=catalog;
const router=createRouter({'/':'home','/products':'catalog','/products/:id':'product','/saved':'saved','/orders':'orders','/sell':'seller','/account':'account','/seller/listings':'listings','/seller/orders':'seller-orders','/admin':'admin','/admin/orders':'admin-orders','/how-it-works':'instructions'});
const landing=document.querySelector('#landing-page'),shell=document.querySelector('#page-shell'),target=document.querySelector('#page-content'),footer=document.querySelector('.footer');
const header=landing.querySelector('header').cloneNode(true);header.id='page-header';shell.prepend(header);footer.before(shell);
const controller=new AbortController(),disposers=[];
const on=(target,type,fn)=>target.addEventListener(type,fn,{signal:controller.signal});
const api={navigate:router.navigate,favorites,drafts,favorite:saved.favorite,addDraft:orders.addDraft,removeDraft:orders.removeDraft,checkoutPanel,refreshCatalog};
disposers.push(saved.dispose,orders.dispose,catalog.dispose);

// Existing home controls keep their appearance; navigation now opens full pages.
$('.category-card').each((button,index)=>on(button,'click',()=>router.navigate('/products?category='+categories[index+1].id)));
$('.view-all,.promo-meat .btn').on('click',()=>router.navigate('/products'),{signal:controller.signal});
$('.promo-dairy .btn').on('click',()=>router.navigate('/products?category=dairy'),{signal:controller.signal});
$('.seller-header-button,.hero-cta button').on('click',()=>router.navigate(['account','seller'].includes(router.route().name)?'/account?view=login':'/sell'),{signal:controller.signal});
let focusSearch=false;
$('.header-search').on('click',()=>{focusSearch=true;router.navigate('/products')},{signal:controller.signal});
const homeCards=[...landing.querySelectorAll('.product-card')];
homeCards.forEach(card=>{
 for(const button of card.querySelectorAll('.product-photo,.product-title,.details-link'))on(button,'click',()=>{if(card.dataset.productId)router.navigate('/products/'+card.dataset.productId)});
 on(card.querySelector('.favorite'),'click',()=>{const id=Number(card.dataset.productId);if(id)api.favorite(id,!favorites().includes(id))});
});
const homeTabs=[...landing.querySelectorAll('.filter-tabs button')],homeCategories=['all','cow','sheep','horse','dairy'];
const [homeCategory,setHomeCategory]=createSignal('all');
homeTabs.forEach((button,index)=>on(button,'click',()=>setHomeCategory(homeCategories[index])));
function closeMenus(){for(const nav of document.querySelectorAll('.main-nav'))nav.classList.remove('is-open');for(const menu of document.querySelectorAll('.mobile-menu')){menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Цэс нээх')}for(const button of document.querySelectorAll('.nav-toggle')){button.setAttribute('aria-expanded','false');button.nextElementSibling.hidden=true}}
for(const head of [landing.querySelector('header'),header]){
 const menu=head.querySelector('.mobile-menu'),nav=head.querySelector('nav');
 const toggle=head.querySelector('.nav-toggle'),options=toggle.nextElementSibling;
 options.id=head.id+'-products';toggle.setAttribute('aria-controls',options.id);
 nav.id=head.id+'-navigation';menu.setAttribute('aria-controls',nav.id);
 on(toggle,'click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));options.hidden=!open});
 on(toggle,'keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();toggle.setAttribute('aria-expanded','true');options.hidden=false;options.querySelector('a').focus()}});
 on(head,'keydown',event=>{if(event.key==='Escape'){if(!options.hidden)toggle.focus();else if(nav.classList.contains('is-open'))menu.focus();closeMenus()}});
 on(head,'focusout',event=>{if(!head.contains(event.relatedTarget))closeMenus()});
 on(menu,'click',()=>{const open=nav.classList.toggle('is-open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Цэс хаах':'Цэс нээх')});
 on(nav,'click',event=>{if(event.target.closest('a'))closeMenus()});
}
on(document,'keydown',event=>{if(event.key==='Escape')closeMenus()});
on(document,'click',event=>{if(!event.target.closest('.site-header'))closeMenus()});
// Keep the homepage composition; fill its four slots from the current public catalog.
const homeGrid=landing.querySelector('.product-grid');
const homeStatus=el('div',{class:'sample-notice',role:'status',hidden:true,'data-catalog-status':''});homeGrid.before(homeStatus);
disposers.push(createEffect(()=>{
 const status=catalogStatus(),category=homeCategory(),ids=favorites();
 homeTabs.forEach((tab,index)=>{const active=homeCategories[index]===category;tab.classList.toggle('active',active);tab.setAttribute('aria-pressed',String(active))});
 const featured=status==='ready'?getProducts().filter(p=>category==='all'||p.category===category).slice(0,homeCards.length):[];
 homeStatus.hidden=status==='ready'&&featured.length>0;homeGrid.hidden=status!=='ready'||!featured.length;
 if(status==='error')homeStatus.replaceChildren(el('p',{text:'Бүтээгдэхүүн ачаалж чадсангүй. Дахин оролдоно уу.'}),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:refreshCatalog}));
 else if(status==='loading')homeStatus.replaceChildren(el('p',{text:'Бүтээгдэхүүн ачаалж байна…'}));
 else if(!featured.length)homeStatus.replaceChildren(el('p',{text:'Энэ ангилалд бүтээгдэхүүн олдсонгүй.'}),el('a',{class:'btn btn-outline',href:'#/products',text:'Бүх бүтээгдэхүүн'}));
 homeCards.forEach((card,index)=>{
  const p=featured[index];card.hidden=!p;if(!p){delete card.dataset.productId;return}
  card.dataset.productId=String(p.id);
  for(const [selector,value] of Object.entries({'.product-title':p.title,'.price':catalogPrice(p),'.seller-avatar':p.initials,'.seller-name>span':p.seller,'.seller-name small':sellerLabel(p),'.listing-label':listingLabel(p)}))card.querySelector(selector).textContent=value;
  const image=card.querySelector('img');image.src=p.image;image.alt=p.title;
  const meta=card.querySelectorAll('.product-meta>span');
  for(const [node,value] of [[meta[0],p.weight],[meta[1],p.location]]){for(const child of [...node.childNodes])if(child.nodeType===Node.TEXT_NODE)child.remove();node.append(document.createTextNode(value))}
  for(const button of card.querySelectorAll('.product-photo,.details-link'))button.setAttribute('aria-label',p.title+' дэлгэрэнгүй');
  const button=card.querySelector('.favorite'),liked=ids.includes(p.id);button.classList.toggle('is-liked',liked);button.setAttribute('aria-pressed',String(liked));button.setAttribute('aria-label',liked?'Хадгалснаас хасах':'Хадгалах');button.querySelector('svg').setAttribute('fill',liked?'currentColor':'none');
 });
}));
let previousPath,previousViewKey,view={};
disposers.push(createEffect(()=>{
 const route=router.route(),ids=favorites(),status=catalogStatus();drafts();if(!route)return;
 const home=['home','instructions'].includes(route.name),needsCatalog=['catalog','saved','product'].includes(route.name);
 const viewKey=route.path+':'+(needsCatalog?status:'static')+(route.name==='account'?route.query.toString():''),changed=previousViewKey!==viewKey;
 landing.hidden=!home;shell.hidden=home;
 const accountScene=['account','seller'].includes(route.name);
 shell.classList.toggle('account-shell',accountScene);
 header.querySelector('.seller-header-button span').textContent=accountScene?'Нэвтрэх / Бүртгүүлэх':'Малчнаар бүртгүүлэх';
 if(changed){
  view.dispose?.();target.replaceChildren();view={};closeMenus();
  if(needsCatalog&&status!=='ready'){
   target.append(breadcrumb('Бүтээгдэхүүн'),heading(status==='error'?'Бүтээгдэхүүн ачаалж чадсангүй':'Бүтээгдэхүүн ачаалж байна…',''));
   if(status==='error')target.append(el('button',{class:'btn btn-primary',text:'Дахин ачаалах',onclick:refreshCatalog}));
   else target.append(el('p',{role:'status',text:'Түр хүлээнэ үү.'}));
  }else if(route.name==='catalog')view=catalogPage(target,api);
  else if(route.name==='saved')view=savedPage(target,api);
  else if(route.name==='product')view=detailPage(target,api,route.params.id);
  else if(route.name==='orders'){const remote=remoteOrdersPage(target,'customer',{embedded:true});view={...ordersPage(target,api),dispose:remote.dispose}}
  else if(route.name==='seller')view=registrationPage(target,{categories});
  else if(route.name==='account')view=accountPage(target,api,route);
  else if(route.name==='listings')view=listingsPage(target,{refreshCatalog});
  else if(route.name==='seller-orders')view=remoteOrdersPage(target,'seller');
  else if(route.name==='admin-orders')view=remoteOrdersPage(target,'admin');
  else if(route.name==='admin')view=adminPage(target);
  else if(!home)view=missingPage(target);
  const initial=previousPath===undefined;previousPath=route.path;previousViewKey=viewKey;
  requestAnimationFrame(()=>{if(home){if(route.name==='instructions')document.querySelector('#how-it-works').scrollIntoView();else if(!initial)window.scrollTo(0,0)}else{window.scrollTo(0,0);if(!initial)target.focus({preventScroll:true})}});
 }
 view.update?.(route,ids);
 if(focusSearch&&status==='ready'){focusSearch=false;requestAnimationFrame(()=>target.querySelector('mc-search')?.focus())}
 const titles={account:'Миний бүртгэл',catalog:'Бүтээгдэхүүн',saved:'Хадгалсан',orders:'Миний захиалга',seller:'Малчнаар бүртгүүлэх',product:findProduct(route.params.id)?.title||'Бүтээгдэхүүн олдсонгүй','not-found':'Хуудас олдсонгүй'};
 Object.assign(titles,{listings:'Миний зарууд','seller-orders':'Ирсэн захиалга',admin:'Удирдлага','admin-orders':'Захиалгын хяналт'});
 document.title=home?'МАЛЧИН — Монгол нутгийн шим':`${titles[route.name]} · МАЛЧИН`;
 for(const navLink of header.querySelectorAll('nav a')){if(navLink.getAttribute('href')==='#'+route.path)navLink.setAttribute('aria-current','page');else navLink.removeAttribute('aria-current')}
}));
refreshCatalog();
if(import.meta.hot)import.meta.hot.dispose(()=>{controller.abort();view.dispose?.();disposers.forEach(stop=>stop());router.dispose();header.remove()});
