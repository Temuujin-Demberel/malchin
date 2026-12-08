import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base=process.env.BASE_URL||'http://127.0.0.1:5173';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname),'Phase 1 checks run locally');
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||(process.platform==='win32'?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});
const page=await browser.newPage(),errors=[],passed=[],layouts=[];
page.on('pageerror',error=>errors.push(error.message));
fs.mkdirSync('test-results/phase1',{recursive:true});
let navigation=0;
// A changed query forces a fresh document, including persisted state and mocked API responses.
async function go(path){await page.goto(base+'/?phase1='+ ++navigation+'#'+path,{waitUntil:'networkidle'});if(path!=='/')try{await page.locator('#page-content h1').waitFor()}catch(error){await page.screenshot({path:'test-results/phase1/navigation-failure.png',fullPage:true});throw new Error(`Navigation failed for ${path} at ${page.url()}; browser errors: ${errors.join('; ')}`,{cause:error})}}
async function count(value){await page.waitForFunction(n=>document.querySelectorAll('#page-content mc-product-card').length===n,value)}
async function check(name,run){await run();passed.push(name);console.log('PASS',name)}
const seed=(await (await fetch(base+'/api/products')).json()).products;
assert.equal(seed.length,4,'Use the isolated seeded local D1 database');
try{
 await check('Invalid filter links normalize; zero is a real price ceiling',async()=>{
  await go('/products?category=bad&location=bad&sort=bad&max=-1');await count(4);
  assert.equal(new URL(page.url()).hash,'#/products');
  assert.equal(await page.locator('select[name=category]').inputValue(),'all');
  await go('/products?max=0');await count(0);assert.equal(await page.locator('input[name=max]').inputValue(),'0');
  await go('/products?max=9007199254740992');await count(4);assert.equal(await page.locator('input[name=max]').inputValue(),'');
  await go('/products?sort=price-desc');assert.deepEqual(await page.locator('mc-product-card').evaluateAll(nodes=>nodes.map(n=>n.product.price)),[2800000,1600000,950000,25000]);
 });
 await check('Saved search stays scoped; reset stays saved; unavailable saved IDs can be removed',async()=>{
  await page.evaluate(()=>localStorage.setItem('malchin:favorites','[4,999]'));
  await go('/saved?q='+encodeURIComponent('үх'));await count(0);
  await page.locator('mc-search input').focus();assert.equal(await page.locator('mc-search [role=option]').count(),0);
  await page.locator('mc-product-list .empty-state button').click();await count(1);assert.equal(new URL(page.url()).hash,'#/saved');
  await page.locator('.catalog-results .text-button').click();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('malchin:favorites'))),[4]);
 });
 await check('Unavailable drafts remain visible and deletable; prices are current catalog amounts',async()=>{
  await page.evaluate(()=>localStorage.setItem('malchin:drafts',JSON.stringify([{id:'missing',productId:999,delivery:'pickup'},{id:'available',productId:4,delivery:'delivery'}])));
  await go('/orders?tab=drafts');assert.equal(await page.locator('.order-row').count(),2);
  assert.match(await page.locator('.order-unavailable').textContent(),/#999/);
  assert.equal(await page.locator('.order-unavailable .price').count(),0);
  assert.match(await page.locator('.order-list .price').textContent(),/25,000/);
  await page.locator('.order-unavailable button').click();assert.equal(await page.locator('.order-row').count(),1);
  await page.locator('.order-row button').click();await page.locator('.empty-state').waitFor();
 });
 await check('Homepage uses current product IDs, filters beyond four slots, and honors separate sample flags',async()=>{
  const products=seed.map((p,index)=>({...p,id:101+index,isSample:0,sellerIsSample:0}));
  products.push({...seed[3],id:105,title:'Шинэ ааруул',isSample:1,sellerIsSample:1});
  await page.route('**/api/products?**',route=>route.fulfill({json:{products,nextCursor:null}}));
  await go('/');
  assert.deepEqual(await page.locator('#landing-page .product-card:visible').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.productId))),[101,102,103,104]);
  assert.equal(await page.locator('#landing-page .seller-name small').first().textContent(),'Малчин');
  assert.equal(await page.locator('#landing-page .listing-label').first().textContent(),'Бүтээгдэхүүний зар');
  await page.locator('#landing-page .filter-tabs button').last().click();
  await page.waitForFunction(()=>document.querySelectorAll('#landing-page .product-card:not([hidden])').length===2);
  assert.deepEqual(await page.locator('#landing-page .product-card:visible').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.productId))),[104,105]);
  await page.locator('#landing-page .product-card:visible .favorite').last().click();
  assert.ok((await page.evaluate(()=>JSON.parse(localStorage.getItem('malchin:favorites')))).includes(105));
  await page.locator('#landing-page .product-card:visible .product-title').last().click();await page.locator('.detail-summary').waitFor();
  assert.equal(new URL(page.url()).hash,'#/products/105');
  assert.match(await page.locator('.detail-specs').textContent(),/Жишиг зар/);
  assert.match(await page.locator('.seller-profile').textContent(),/Малчин · Загвар/);
  await go('/products/101');assert.match(await page.locator('.detail-specs').textContent(),/Бүтээгдэхүүний зар/);
  assert.doesNotMatch(await page.locator('.seller-profile').textContent(),/Загвар/);
  await page.unroute('**/api/products?**');
  await page.evaluate(()=>localStorage.clear());
 });
 await check('Loading, error and empty homepage never expose fallback sample cards',async()=>{
  let release;const gate=new Promise(resolve=>{release=resolve});
  await page.route('**/api/products?**',async route=>{await gate;await route.fulfill({status:503,json:{error:'catalog_unavailable'}})});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('[data-catalog-status]').waitFor();
  assert.equal(await page.locator('#landing-page .product-card:visible').count(),0);
  assert.match(await page.locator('[data-catalog-status]').textContent(),/ачаалж байна/);
  release();await page.locator('[data-catalog-status] button').waitFor();
  assert.equal(await page.locator('#landing-page .product-card:visible').count(),0);
  await page.unroute('**/api/products?**');
  await page.route('**/api/products?**',route=>route.fulfill({json:{products:[],nextCursor:null}}));
  await page.locator('[data-catalog-status] button').click();await page.locator('[data-catalog-status] a').waitFor();
  assert.equal(await page.locator('#landing-page .product-card:visible').count(),0);
  await page.unroute('**/api/products?**');
 });
 await check('Responsive routes, readable text, footer links and Cyrillic at 320–1440px',async()=>{
  for(const width of [320,390,768,1024,1440])for(const route of ['/','/products','/products/1','/saved','/orders','/sell']){
   await page.setViewportSize({width,height:1000});await go(route);
   const result=await page.evaluate(()=>{
    const elements=[];
    function walk(root){for(const node of root.querySelectorAll('*')){if(node.shadowRoot)walk(node.shadowRoot);if(node.getBoundingClientRect().width&&node.getBoundingClientRect().height&&[...node.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))elements.push(node)}}
    walk(document.body);
    return {scroll:document.documentElement.scrollWidth,tiny:elements.filter(n=>parseFloat(getComputedStyle(n).fontSize)<13).map(n=>({tag:n.tagName,text:n.textContent.slice(0,50),size:getComputedStyle(n).fontSize})),broken:document.body.innerText.includes('???')};
   });
   layouts.push({width,route,...result});assert.ok(result.scroll<=width,JSON.stringify(layouts.at(-1)));assert.deepEqual(result.tiny,[],JSON.stringify(layouts.at(-1)));assert.equal(result.broken,false);
   if(width===390||width===1440){await page.locator('footer').scrollIntoViewIfNeeded();await page.screenshot({path:`test-results/phase1/${route.replaceAll('/','')||'home'}-${width}.png`,fullPage:true});}
  }
  for(const [href,expected] of [['#/products?category=dairy','catalog'],['#/saved','saved'],['#/orders','orders'],['#/account?view=choose','account'],['#/how-it-works','instructions']]){
   await page.locator(`footer a[href="${href}"]`).click();await page.waitForURL(url=>url.hash===href);
   if(expected==='catalog')await count(1);
   if(expected==='instructions')assert.equal(await page.locator('#how-it-works').isVisible(),true);
  }
  await page.locator('footer .brand').click();assert.equal(new URL(page.url()).hash,'#/');
  for(const width of [390,850,1024]){
   await page.setViewportSize({width,height:1000});await go('/products');await page.locator('#page-header .mobile-menu').click();
   assert.equal(await page.locator('#page-header .main-nav').isVisible(),true);
   await page.keyboard.press('Escape');assert.equal(await page.locator('#page-header .main-nav').isVisible(),false);
  }
 });
 await check('Light and Shadow DOM share card typography; long Cyrillic content and large prices fit',async()=>{
  await page.setViewportSize({width:1440,height:1000});await go('/');
  const home=await page.locator('.product-title').first().evaluate(n=>{const s=getComputedStyle(n);return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight]});
  await go('/products');
  const card=await page.locator('mc-product-card .title').first().evaluate(n=>{const s=getComputedStyle(n);return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight]});
  assert.deepEqual(card,home);
  const long={...seed[0],title:'Өвлийн идэш — Үхрийн мах '.repeat(6),seller:'Өлзийбаярын Үүрийнтуяа',location:'Баянхонгорын урт нэртэй сум',price:Number.MAX_SAFE_INTEGER};
  await page.route('**/api/products?**',route=>route.fulfill({json:{products:[long],nextCursor:null}}));
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:1000});await go('/products');await count(1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.ok(await page.locator('mc-product-card article').evaluate(n=>n.scrollWidth<=n.clientWidth));
  }
  await page.unroute('**/api/products?**');
  await go('/products/1');await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'200% text sizing');
  await page.evaluate(()=>document.documentElement.style.fontSize='');
 });
 if(process.platform==='win32')await check('Mongolian Ө/Ү/Ё use one font family per body or heading sample',async()=>{
  await go('/products/1');
  await page.evaluate(()=>{for(const tag of ['p','h1']){const node=document.createElement(tag);node.id='font-probe-'+tag;node.textContent='Монгол Өө Үү Ёё';document.querySelector('#page-content').append(node)}});
  const cdp=await page.context().newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  const {root}=await cdp.send('DOM.getDocument');
  for(const [tag,family] of [['p','Segoe UI'],['h1','Times New Roman']]){
   const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#font-probe-'+tag});
   const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});assert.equal(fonts.length,1);assert.equal(fonts[0].familyName,family);assert.ok(fonts[0].glyphCount>0);
  }
  await cdp.detach();
 });
 assert.deepEqual(errors,[]);
 fs.writeFileSync('test-results/phase1/report.json',JSON.stringify({passed,layouts,errors},null,2));
 console.log('ALL PASS',passed.length,'Phase 1 groups');
}finally{await browser.close()}
