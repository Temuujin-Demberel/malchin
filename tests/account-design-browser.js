import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base=process.env.BASE_URL;
assert.ok(base&&['127.0.0.1','localhost'].includes(new URL(base).hostname),'Use the local Vite server');
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const output='test-results/account-design';fs.mkdirSync(output,{recursive:true});
const results=[];
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 const go=async query=>{await page.goto(base+'/#/account'+query);await page.locator('.auth-title').waitFor();await page.evaluate(()=>document.fonts.ready)};
 const check=async(name,run)=>{await run();results.push(name);console.log('PASS '+name)};
 await check('All five guest views fit 320, 390, 768, 1024 and 1440px',async()=>{
  for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});
   for(const [name,query] of [['welcome',''],['login','?view=login'],['choose','?view=choose'],['seller','?view=register&type=seller'],['customer','?view=register&type=customer']]){
    await go(query);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${name} overflow at ${width}`);
    assert.equal(await page.locator('#page-content h1').count(),1);
    const clipped=await page.locator('.auth-experience input,.auth-experience button').evaluateAll(nodes=>nodes.filter(node=>{const r=node.getBoundingClientRect();return r.width&&r.height&&(r.left<0||r.right>innerWidth||r.width<44||r.height<44)}).map(node=>node.outerHTML));
    assert.deepEqual(clipped,[],`${name} controls at ${width}`);
    if([390,1440].includes(width))await page.screenshot({path:`${output}/${name}-${width}.png`,fullPage:true});
   }
  }
 });
 await check('Welcome, role selection, Back and browser history work',async()=>{
  await go('');await page.getByRole('button',{name:'Бүртгэл үүсгэх',exact:true}).click();await page.locator('.auth-choices').waitFor();
  await page.getByRole('button',{name:/Малчин \(Борлуулагч\)/}).click();await page.locator('[name=passwordConfirmation]').waitFor();
  assert.match(await page.locator('.auth-description').textContent(),/байршлаа/);
  await page.getByRole('button',{name:'Буцах',exact:true}).click();await page.locator('.auth-choices').waitFor();
  await page.getByRole('button',{name:/Хэрэглэгч \(Худалдан авагч\)/}).click();await page.locator('[name=passwordConfirmation]').waitFor();
  await page.goBack();await page.locator('.auth-choices').waitFor();await page.goForward();await page.locator('[name=passwordConfirmation]').waitFor();
 });
 await check('Password toggle and confirmation prevent invalid registration',async()=>{
  await page.getByLabel('Овог',{exact:true}).fill('Туршилтын');await page.getByLabel('Нэр',{exact:true}).fill('хэрэглэгч');await page.getByLabel('Утасны дугаар',{exact:true}).fill('99112233');
  await page.getByLabel('Шинэ нууц үг',{exact:true}).fill('Local validation password!');await page.getByLabel('Нууц үг давтах',{exact:true}).fill('A different password!');
  let registrations=0;const count=request=>{if(request.url().endsWith('/api/auth/register'))registrations++};page.on('request',count);
  await page.locator('.auth-form button[type=submit]').click();assert.equal(registrations,0);
  assert.equal(await page.locator('[name=passwordConfirmation]').evaluate(input=>input.validity.customError),true);
  await page.getByLabel('Нууц үг давтах',{exact:true}).fill('Local validation password!');assert.equal(await page.locator('.auth-form').evaluate(form=>form.checkValidity()),true);
  await page.getByRole('button',{name:'Шинэ нууц үг харуулах',exact:true}).click();assert.equal(await page.locator('[name=password]').getAttribute('type'),'text');
  await page.getByRole('button',{name:'Шинэ нууц үг нуух',exact:true}).click();assert.equal(await page.locator('[name=password]').getAttribute('type'),'password');page.off('request',count);
 });
 await check('Failed and pending submissions preserve fields and prevent duplicate requests',async()=>{
  await go('?view=login');let release,requests=0;
  await page.route('**/api/auth/login',async route=>{requests++;await new Promise(resolve=>{release=resolve});await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Түр алдаа. Дахин оролдоно уу.'})})});
  await page.getByLabel('Утасны дугаар',{exact:true}).fill('88112233');await page.getByLabel('Нууц үг',{exact:true}).fill('Local validation password!');
  await page.locator('.auth-form button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('.auth-form').getAttribute('aria-busy')==='true');
  await page.locator('.auth-form').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
  assert.equal(requests,1);assert.equal(await page.locator('.auth-form button[type=submit]').isDisabled(),true);
  release();await page.waitForFunction(()=>document.querySelector('.auth-form').getAttribute('aria-busy')==='false');
  assert.equal(await page.getByLabel('Утасны дугаар',{exact:true}).inputValue(),'88112233');assert.ok(await page.locator('.form-feedback').textContent());
  assert.equal(await page.locator('.form-feedback').evaluate(node=>node===document.activeElement),true);await page.unroute('**/api/auth/login');
 });
 await check('200% text, reduced motion and mobile navigation remain usable',async()=>{
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await go('?view=login');
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:`${output}/login-text-200.png`,fullPage:true});await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.locator('#page-header .mobile-menu').click();await page.locator('#page-header .nav-toggle').click();
  assert.equal(await page.locator('#page-header .nav-options').isVisible(),true);await page.keyboard.press('Escape');assert.equal(await page.locator('#page-header .nav-options').isVisible(),false);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#page-header .main-nav').isVisible(),false);
 });
 await check('Login/register always opens account; desktop and mobile navigation agree',async()=>{
  await page.setViewportSize({width:1440,height:900});
  for(const route of ['/','/products','/sell','/account?view=login','/account?view=register&type=customer']){
   await page.goto(base+'/#'+route);const head=page.locator(route==='/'?'#top':'#page-header');
   const account=head.getByRole('link',{name:'Нэвтрэх / Бүртгүүлэх',exact:true});
   assert.equal(await account.getAttribute('href'),'#/account');await account.click();await page.locator('.auth-welcome-actions').waitFor();
   assert.equal(new URL(page.url()).hash,'#/account');assert.equal(await page.locator('#page-content h1').textContent(),'МАЛЧИН ЗАХ ЗЭЭЛД ТАВТАЙ МОРИЛ');
  }
  await page.setViewportSize({width:390,height:844});
  for(const route of ['/','/products','/sell']){
   await page.goto(base+'/#'+route);const head=page.locator(route==='/'?'#top':'#page-header');
   await head.locator('.mobile-menu').click();await head.locator('nav a[href="#/account"]').click();await page.locator('.auth-welcome-actions').waitFor();
   assert.equal(new URL(page.url()).hash,'#/account');
  }
 });
 await check('Every signup entry uses account selection; legacy sell redirects and API retry works',async()=>{
  await page.setViewportSize({width:1440,height:900});await page.goto(base+'/');
  await page.locator('.hero-cta a[href="#/account?view=choose"]').click();await page.locator('.auth-choices').waitFor();
  assert.ok(page.url().endsWith('#/account?view=choose'));assert.equal(await page.locator('.account-shell').count(),1);assert.equal(await page.locator('a[href="#/sell"]').count(),0);
  for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if([390,1440].includes(width))await page.screenshot({path:`${output}/sell-welcome-${width}.png`,fullPage:true});
  }
  await page.getByRole('button',{name:/Малчин \(Борлуулагч\)/}).click();await page.locator('[name=passwordConfirmation]').waitFor();assert.match(await page.locator('#page-content h1').textContent(),/Малчны/);assert.equal(await page.locator('[name=email]').count(),0);
  await page.goBack();await page.locator('.auth-choices').waitFor();await page.getByRole('button',{name:/Хэрэглэгч \(Худалдан авагч\)/}).click();await page.locator('[name=passwordConfirmation]').waitFor();assert.match(await page.locator('#page-content h1').textContent(),/Хэрэглэгчийн/);
  await page.route('**/api/auth/me',route=>route.fulfill({status:502,contentType:'text/html',body:'API unavailable'}));
  await page.goto(base+'/#/sell');await page.locator('.auth-card [role=alert]').waitFor();assert.equal(await page.locator('.account-shell').count(),1);assert.ok(page.url().endsWith('#/account?view=choose'));
  await page.unroute('**/api/auth/me');await page.getByRole('button',{name:'Дахин ачаалах',exact:true}).click();await page.locator('.auth-choices').waitFor();
  await page.getByRole('button',{name:'Буцах',exact:true}).click();await page.getByRole('button',{name:'Нэвтрэх',exact:true}).click();await page.locator('[name=phone]').waitFor();
 });
 await check('Account styling is removed when returning to the marketplace',async()=>{
  await page.goto(base+'/#/products');await page.locator('mc-product-list').waitFor();assert.equal(await page.locator('.account-shell').count(),0);
  assert.equal(await page.locator('#page-header .account-header-link').getAttribute('href'),'#/account');assert.deepEqual(errors,[]);
 });
 fs.writeFileSync(`${output}/report.json`,JSON.stringify({passed:results},null,2));
}finally{await browser.close()}
