import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL;
assert.ok(base&&['localhost','127.0.0.1'].includes(new URL(base).hostname),'Local testing only');
const credentials=Object.fromEntries(fs.readFileSync('.wrangler/.env.local-test-users','utf8').split(/\r?\n/).filter(line=>line&&!line.startsWith('#')).map(line=>{const split=line.indexOf('=');return [line.slice(0,split),line.slice(split+1)]}));
assert.equal(base,credentials.LOCAL_TEST_ORIGIN);
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const passed=[],errors=[],output='test-results/workspace';fs.mkdirSync(output,{recursive:true});
async function check(label,fn){await fn();passed.push(label);console.log('PASS',label)}
async function layouts(page,label){for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' overflow '+width);
 assert.equal(await page.locator('#page-content h1').count(),1);
 const small=await page.locator('#page-content button:visible').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().height<43).map(n=>n.textContent));assert.deepEqual(small,[],label+' small controls');
 if(width===390||width===1440)await page.screenshot({path:`${output}/${label}-${width}.png`,fullPage:true});
}}
try{
 for(const role of ['SELLER','CUSTOMER']){
  const context=await browser.newContext(),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await check(role+' login updates header and shows account dashboard',async()=>{
   await page.goto(base+'/#/account?view=login',{waitUntil:'networkidle'});
   await page.locator('[name=phone]').fill(credentials[role+'_PHONE']);await page.locator('[name=password]').fill(credentials[role+'_PASSWORD']);await page.locator('.auth-form button[type=submit]').click();await page.locator('.profile-card').waitFor();
   assert.equal(await page.locator('#page-header .account-header-link span').textContent(),'Миний бүртгэл');assert.equal(await page.locator('.account-shell').count(),0);
   assert.equal(await page.locator('.account-action-card[href="#/seller/listings"]').count(),role==='SELLER'?1:0);
   assert.ok(!(await page.locator('#page-content').textContent()).includes('LOCAL TEST FIXTURE'));await layouts(page,role.toLowerCase()+'-account');
  });
  if(role==='SELLER'){
   await check('Approved seller onboarding redirects to listings; edit fields reflect category and delivery',async()=>{
    await page.goto(base+'/#/account?view=onboarding',{waitUntil:'networkidle'});await page.locator('.listing-card').first().waitFor();assert.ok(page.url().endsWith('#/seller/listings'));
    assert.equal(await page.locator('#page-header [data-orders-nav]').getAttribute('href'),'#/seller/orders');await layouts(page,'seller-listings');
    await page.locator('.listing-card').first().getByRole('button',{name:'Засах',exact:true}).click();await page.locator('.listing-editor').waitFor();
    assert.equal(await page.locator('[name=ageMonths]').isVisible(),false);assert.equal(await page.locator('[name=whole]').isVisible(),false);assert.equal(await page.locator('[name=unit]').isVisible(),true);
    await page.selectOption('[name=delivery]','no');assert.equal(await page.locator('[name=deliveryFee]').isVisible(),false);await layouts(page,'listing-edit');
    await page.getByRole('button',{name:'Буцах',exact:true}).click();await page.locator('.listing-card').first().waitFor();
    await page.goto(base+'/#/seller/orders',{waitUntil:'networkidle'});await page.locator('.remote-orders .workspace-empty,.remote-orders .order-card').first().waitFor();await layouts(page,'seller-orders');
   });
  }
  await check(role+' submitted orders and local drafts stay separate and survive navigation',async()=>{
   await page.goto(base+'/#/products/4',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Захиалгын ноорог үүсгэх',exact:true}).click();await page.locator('.order-row').waitFor();assert.match(page.url(),/orders\?tab=drafts$/);
   assert.equal(await page.locator('.remote-orders').count(),0);await page.locator('.workspace-tabs a[href="#/orders"]').click();await page.locator('.remote-orders .workspace-empty,.remote-orders .order-card').first().waitFor();assert.equal(await page.locator('.order-list').count(),0);await layouts(page,role.toLowerCase()+'-purchases');
   await page.locator('.workspace-tabs a[href="#/orders?tab=drafts"]').click();await page.locator('.order-row').waitFor();await page.reload({waitUntil:'networkidle'});await page.locator('.order-row').waitFor();await layouts(page,role.toLowerCase()+'-drafts');await page.locator('.order-row button').click();await page.locator('.order-list .empty-state').waitFor();
  });
  await check(role+' logout restores guest header',async()=>{
   await page.goto(base+'/#/account',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Гарах',exact:true}).click();await page.locator('.auth-form [name=phone]').waitFor();assert.equal(await page.locator('#page-header .account-header-link span').textContent(),'Нэвтрэх / Бүртгүүлэх');assert.equal(await page.locator('.workspace-sidebar').isVisible(),false);
  });
  await context.close();
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(output+'/report.json',JSON.stringify({passed,errors},null,2));
}finally{await browser.close()}
