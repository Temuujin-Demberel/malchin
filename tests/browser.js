import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL||'http://127.0.0.1:5175';
const executablePath=process.env.BROWSER_EXECUTABLE||(process.platform==='win32'?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined);
fs.mkdirSync('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[],requests=[],passed=[],layouts=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('response',response=>{if(response.status()>=400)requests.push(`${response.status()} ${response.url()}`)});
async function check(name,fn){await fn();passed.push(name);console.log('PASS',name)}
async function go(path){await page.goto(base+'/#'+path,{waitUntil:'networkidle'});await page.locator('#page-content h1').waitFor()}
async function cards(n){await page.waitForFunction(n=>document.querySelectorAll('#page-content mc-product-card').length===n,n)}
const design=()=>page.evaluate(()=>[...document.querySelector('main').querySelectorAll('*'),...document.querySelector('footer').querySelectorAll('*')].filter(node=>!node.closest("[data-catalog-status]")).map(node=>({rect:node.getBoundingClientRect().toJSON(),css:Object.fromEntries([...getComputedStyle(node)].filter(key=>!key.startsWith('--')).map(key=>[key,getComputedStyle(node).getPropertyValue(key)]))})));
async function comparePixels(before,after){
 const reader=await browser.newPage();
 const ratio=await reader.evaluate(async images=>{
  const data=[];let width,height;
  for(const source of images){const image=new Image();image.src=source;await image.decode();if(width&&(width!==image.width||height!==image.height))return 1;width=image.width;height=image.height;const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);data.push(ctx.getImageData(0,0,width,height).data)}
  let different=0;for(let i=0;i<data[0].length;i+=4)if([0,1,2].some(k=>Math.abs(data[0][i+k]-data[1][i+k])>16))different++;
  return different/(width*height);
 },[before,after].map(buffer=>'data:image/png;base64,'+buffer.toString('base64')));await reader.close();return ratio;
}
try{
 await check('Approved landing page matches reference pixels on desktop and mobile',async()=>{
  // Current approved HTML is the baseline; API status nodes are excluded separately.
  const originalHTML=fs.readFileSync("index.html","utf8");
  const referenceHTML=originalHTML.replace(/<script[^>]*src="\/src\/main\.js"[^>]*><\/script>/,"");
  assert.notEqual(originalHTML,referenceHTML,"Reference must disable application rendering");
  await page.route("**/__landing-reference.html",route=>route.fulfill({status:200,contentType:"text/html",body:referenceHTML}));
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   await page.goto(base+'/__landing-reference.html',{waitUntil:'networkidle'});
   // Force lazy artwork to settle before comparing the full page.
   await page.locator('footer').scrollIntoViewIfNeeded();await page.evaluate(()=>window.scrollTo(0,0));
   await page.waitForFunction(()=>[...document.images].every(img=>img.complete));
   await page.evaluate(async()=>{await Promise.all([...document.images].map(image=>image.decode()));window.scrollTo({top:0,behavior:'instant'})});
   const originalDesign=await design();
   const before=await page.screenshot({fullPage:true,animations:'disabled'});
   await page.goto(base,{waitUntil:'networkidle'});await page.locator('footer').scrollIntoViewIfNeeded();await page.evaluate(()=>window.scrollTo(0,0));
   await page.waitForFunction(()=>[...document.images].every(img=>img.complete));
   await page.evaluate(async()=>{await Promise.all([...document.images].map(image=>image.decode()));window.scrollTo({top:0,behavior:'instant'})});
   assert.equal(JSON.stringify(await design())===JSON.stringify(originalDesign),true,'Approved element styles and positions');
   const after=await page.screenshot({path:`test-results/landing-${width}.png`,fullPage:true,animations:'disabled'});
   fs.writeFileSync(`test-results/reference-${width}.png`,before);
   // GPU image resampling can vary slightly even when all computed styles are identical.
   const ratio=await comparePixels(before,after);assert.ok(ratio<0.0005,`Landing screenshot differs at ${width}px: ${ratio}`);
  }
 });
 await page.setViewportSize({width:1440,height:1000});
 await check('Separate catalog route, live search, keyboard autocomplete, detail and browser Back',async()=>{
  await page.goto(base,{waitUntil:'networkidle'});await page.locator('#landing-page .header-search').click();await cards(4);
  await page.waitForFunction(()=>document.querySelector('mc-search')?.shadowRoot.activeElement?.tagName==='INPUT');
  assert.equal(await page.locator('#landing-page').isVisible(),false);
  const input=page.locator('mc-search input');await input.fill('үх');await cards(1);
  assert.equal(await page.locator('mc-search [role=option]').count(),1);
  await input.press('ArrowDown');assert.ok(await input.getAttribute('aria-activedescendant'));await input.press('Enter');
  await page.locator('.detail-photo').waitFor();assert.match(page.url(),/products\/1$/);assert.equal(await page.locator('#page-content h1').textContent(),'Үхрийн мах (бүтэн)');
  await page.goBack();await page.locator('mc-search').waitFor();assert.equal(await input.inputValue(),'Үхрийн мах (бүтэн)');
 });
 await check('Category, location, price, sort, URL reload, empty reset and IME',async()=>{
  await go('/products');await page.selectOption('select[name=category]','dairy');await cards(1);
  await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('select[name=category]').inputValue(),'dairy');
  await page.locator('.filter-panel button').click();await cards(4);
  await page.selectOption('select[name=location]','Төв');await cards(1);
  await page.locator('.filter-panel button').click();await cards(4);
  await page.locator('input[name=max]').fill('30000');await page.locator('input[name=max]').press('Tab');await cards(1);
  await page.locator('.filter-panel button').click();await cards(4);
  await page.selectOption('select[name=sort]','price-asc');assert.match(await page.locator('mc-product-card .title').first().textContent(),/Ааруул/);
  const input=page.locator('mc-search input');await input.fill('байхгүй');await cards(0);await page.locator('mc-product-list .empty-state button').click();await cards(4);
  await input.fill('х');await input.press('Escape');assert.equal(await input.getAttribute('aria-expanded'),'false');
  await input.evaluate(input=>{input.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));input.value='аар';input.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}))});
  assert.equal(await page.locator('mc-search').getAttribute('value'),'х');
  await input.evaluate(input=>input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));await cards(1);
  assert.equal(await page.locator('mc-search [role=option]').count(),1);
 });
 await check('Favorite CustomEvent, keyed identity, saved page and reload persistence',async()=>{
  await go('/products');await page.locator('mc-product-card').first().evaluate(node=>window.__firstCard=node);
  await page.locator('mc-product-card .favorite').first().click();assert.equal(await page.locator('mc-product-card .favorite').first().getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>window.__firstCard===document.querySelector('mc-product-card')),true);
  await page.locator('#page-header a[href="#/saved"]').click();await cards(1);await page.reload({waitUntil:'networkidle'});await cards(1);
  await page.locator('mc-product-card .favorite').click();await cards(0);
 });
 await check('Product to local order draft, persistence, deletion and empty state',async()=>{
  await go('/orders');assert.equal(await page.locator('.empty-state').isVisible(),true);
  await go('/products/4');await page.selectOption('select[name=delivery]','delivery');await page.locator('.detail-summary .btn-primary').click();
  await page.locator('.order-row').waitFor();assert.match(await page.locator('.order-row').textContent(),/Хүргэлтээр авах/);
  await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.order-row').count(),1);
  await page.locator('.order-row button').click();await page.locator('.empty-state').waitFor();
 });
 await check('Seller registration stores browser profile, opens profile and gates editing route',async()=>{
  await go('/sell');assert.equal(await page.locator('.registration-form [name=category]').count(),0);assert.equal(await page.locator('.registration-notice').count(),0);assert.equal(await page.locator('.registration-listing').count(),0);
  await page.locator('.registration-form button').click();assert.equal(await page.locator('.form-success').count(),0);
  for(const [name,value] of Object.entries({name:'Бат',phone:'99112233',province:'Архангай',district:'Цэнхэр'}))await page.locator(`input[name=${name}]`).fill(value);
  await page.locator('input[type=checkbox]').check();await page.locator('.registration-form button').click();await page.locator('.seller-info-page').waitFor();
  assert.match(page.url(),/#\/malchin-info$/);
  assert.match(await page.locator('.seller-profile-card').textContent(),/Бат.*Архангай.*Цэнхэр.*99 11 22 33/s);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('malchin:seller-profile')).phone),'99112233');
  await page.reload({waitUntil:'networkidle'});await page.locator('.seller-profile-card').waitFor();
  await go('/malchin-change');assert.match(page.url(),/#\/malchin-info$/);assert.equal(await page.locator('.seller-change-form').count(),0);
  await page.locator('.seller-profile-edit').click();await page.locator('.seller-change-form').waitFor();
  await page.locator('[name=fullName]').fill('Бат-Эрдэнэ');await page.locator('.seller-change-form button[type=submit]').click();
  await page.locator('.seller-profile-card').waitFor();assert.equal(await page.locator('.seller-profile-card h1').textContent(),'Бат-Эрдэнэ');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('malchin:seller-profile')).fullName),'Бат-Эрдэнэ');
  await page.locator('.seller-profile-listing').click();await page.locator('.information-form').waitFor();
 });
 await check('Livestock information route alias, live summary, image upload and preview',async()=>{
  await go('/sell');assert.equal(await page.locator('.registration-listing').count(),0);
  await go('/malchin-info');await page.locator('.seller-profile-listing').click();await page.locator('.information-form').waitFor();
  assert.match(page.url(),/#\/information-page$/);
  await go('/sell/new');await page.locator('.information-form').waitFor();assert.match(page.url(),/#\/information-page$/);
  const file=page.locator('.information-file-input');
  await file.setInputFiles({name:'mal.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=','base64')});
  assert.equal(await page.locator('.information-photo-thumb').count(),1);
  await page.selectOption('[name=type]','Үхэр');
  for(const [name,value] of Object.entries({weight:'420',price:'2500000'}))await page.locator(`[name=${name}]`).fill(value);
  assert.equal(await page.locator('.information-summary h3').textContent(),'Үхэр');
  assert.equal(await page.locator('.information-completion strong').textContent(),'4/4');
  await page.locator('.information-form button[type=submit]').click();
  await page.locator('.information-dialog').waitFor();assert.match(await page.locator('.information-dialog').textContent(),/Зөвхөн урьдчилан харах/);
  await page.locator('.information-dialog-action').click();assert.equal(await page.locator('.information-dialog').evaluate(dialog=>dialog.open),false);
  await page.locator('.information-photo-thumb button').click();assert.equal(await page.locator('.information-photo-thumb').count(),0);
 });
 await check('Deep links, missing product and unknown route recovery',async()=>{
  for(const path of ['/products/999','/unknown','/products/%E0%A4%A']){await go(path);assert.equal(await page.locator('#page-content h1').textContent(),'Хуудас олдсонгүй')}
  await page.locator('#page-content .btn-primary').click();await cards(4);
 });
 await check('All six pages responsive at 320, 390, 768, 1024 and 1440 pixels',async()=>{
  for(const width of [320,390,768,1024,1440])for(const route of ['/products','/products/1','/saved','/orders','/sell','/malchin-info','/information-page']){
   await page.setViewportSize({width,height:1000});await go(route);
   const scroll=await page.evaluate(()=>document.documentElement.scrollWidth);layouts.push({width,route,scroll});assert.ok(scroll<=width,JSON.stringify(layouts.at(-1)));
   if(width===390||width===1440)await page.screenshot({path:`test-results/${route.slice(1).replaceAll('/','-')}-${width}.png`,fullPage:true});
  }
  await page.setViewportSize({width:390,height:844});await go('/products');await page.locator('#page-header .mobile-menu').click();
  assert.equal(await page.locator('#page-header .mobile-menu').getAttribute('aria-expanded'),'true');await page.locator('#page-header a[href="#/orders"]').click();await page.locator('.order-list').waitFor();
  assert.equal(await page.locator('#page-header .mobile-menu').getAttribute('aria-expanded'),'false');
 });
 await go('/products');const latency=await page.evaluate(async()=>{const input=document.querySelector('mc-search').shadowRoot.querySelector('input'),start=performance.now();input.value='аар';input.dispatchEvent(new InputEvent('input',{bubbles:true}));await new Promise(requestAnimationFrame);return {milliseconds:performance.now()-start,count:document.querySelectorAll('mc-product-card').length}});assert.equal(latency.count,1);assert.ok(latency.milliseconds<200);
 await check('Component attributes, properties, Shadow DOM isolation, themes, hooks and signals',async()=>{
  await page.goto(base+'/components.html',{waitUntil:'networkidle'});const original=await page.locator('mc-product-card .title').evaluate(el=>getComputedStyle(el).color);
  await page.locator('#theme').click();assert.equal(await page.locator('mc-product-card .title').evaluate(el=>getComputedStyle(el).color),original);
  assert.equal(await page.locator('mc-product-card article').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(237, 244, 233)');
  assert.equal(await page.locator('mc-category-tabs button').first().evaluate(el=>getComputedStyle(el).borderTopWidth),'3px');
  await page.locator('#favorite').click();assert.equal(await page.locator('mc-product-card .favorite').getAttribute('aria-pressed'),'true');
  await page.locator('#compact').click();assert.equal(await page.locator('mc-product-card .meta').isVisible(),false);
  await page.locator('#counter button').click();assert.equal(await page.locator('#counter button').textContent(),'Hook count: 1');
  await page.locator('#signal').click();assert.match(await page.locator('#signal-output').textContent(),/1/);
 });
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 fs.writeFileSync('test-results/report.json',JSON.stringify({passed,layouts,searchLatency:latency,errors,requests},null,2));console.log('ALL PASS',passed.length,'groups; search latency',latency);
}finally{await browser.close()}
