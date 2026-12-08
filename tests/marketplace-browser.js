import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {randomInt} from 'node:crypto';
const base=process.env.BASE_URL,state=process.env.D1_TEST_STATE;
assert.ok(base&&['localhost','127.0.0.1'].includes(new URL(base).hostname)&&state?.includes('implementation-test'),'Use the isolated local implementation-test database');
const sql=command=>execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','malchin-catalog','--local','--persist-to',state,'--command',command],{stdio:'pipe'});
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
const errors=[],created=[],passed=[];fs.mkdirSync('test-results/marketplace',{recursive:true});
async function layouts(page,label){for(const width of [360,390,768,1280,1440]){await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' '+width);if(width===390||width===1440)await page.screenshot({path:`test-results/marketplace/${label}-${width}.png`,fullPage:label!=='admin'});}}
async function account(label){
 const context=await browser.newContext(),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const phone=String(randomInt(90000000,99999999)),password='Local marketplace password!';
 async function call(path,data,method=data?'POST':'GET',headers={}){const response=await context.request.fetch(base+path,{method,headers:{Origin:base,...headers},...(data?{data}:{})});return {status:response.status(),data:await response.json()}}
 const registered=await call('/api/auth/register',{lastName:"Test",firstName:label,phone,password});assert.equal(registered.status,201);
 const sms=(await call('/api/auth/send-phone-verification',{})).data;assert.ok(sms.testSMS);
 assert.equal((await call('/api/auth/verify-phone',{challengeId:sms.challengeId,code:sms.testSMS.code})).status,200);
 return {page,call,id:registered.data.user.id,phone,login:()=>call('/api/auth/login',{phone,password})};
}
try{
 const seller=await account('Seller'),customer=await account('Customer'),other=await account('Other'),admin=await account('Admin');
 assert.match(admin.id,/^[a-f0-9-]+$/);execFileSync(process.execPath,['scripts/grant-admin-local.js',admin.id],{stdio:'pipe',env:{...process.env,D1_TEST_STATE:state}});
 assert.equal((await admin.call('/api/auth/me')).data.user,null);assert.equal((await admin.login()).status,200);
 await seller.page.goto(base+'/#/account?view=onboarding',{waitUntil:'networkidle'});
 for(const [name,value] of Object.entries({province:'Төв',district:'Сум'}))await seller.page.locator(`[name=${name}]`).fill(value);
 await seller.page.getByRole('button',{name:'Хүсэлт илгээх'}).click();await seller.page.getByText('Хүсэлт хүлээн авлаа',{exact:true}).waitFor();
 assert.equal((await seller.call('/api/seller/listings')).status,403);
 await admin.page.goto(base+'/#/admin',{waitUntil:'networkidle'});
 const application=admin.page.locator('article').filter({has:admin.page.getByRole('heading',{name:'Test Seller',exact:true})}).filter({has:admin.page.getByRole('button',{name:'Зөвшөөрөх',exact:true})});const approved=admin.page.waitForResponse(r=>r.url().includes('/api/admin/seller-applications/')&&r.request().method()==='PATCH');await application.getByRole('button',{name:'Зөвшөөрөх',exact:true}).click();assert.equal((await approved).status(),200);await seller.page.reload({waitUntil:'networkidle'});await seller.page.locator('.listing-summary').waitFor();await layouts(admin.page,'admin');
 await seller.page.goto(base+'/#/seller/listings',{waitUntil:'networkidle'});await seller.page.getByRole('button',{name:'Шинэ зар',exact:true}).click();
 const title='Local market '+crypto.randomUUID();
 for(const [name,value] of Object.entries({title,weightKg:'250',ageMonths:'36',locality:'Төв, Сум',stockUnits:'2',whole:'1000001',half:'550001'}))await seller.page.locator(`[name=${name}]`).fill(value);
 await seller.page.selectOption('[name=delivery]','yes');await seller.page.locator('[name=deliveryFee]').fill('15000');await seller.page.selectOption('[name=status]','published');await seller.page.getByRole('button',{name:'Хадгалах',exact:true}).click();await seller.page.getByRole('heading',{name:title,exact:true}).waitFor();
 const listing=(await seller.call('/api/seller/listings')).data.listings.find(p=>p.title===title);assert.ok(listing);created.push(listing.id);passed.push('Approval and listing creation through browser');
 for(const width of [360,390,768,1280,1440]){await seller.page.setViewportSize({width,height:1000});assert.ok(await seller.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await seller.page.getByRole('button',{name:'Засах',exact:true}).click();await seller.page.locator('[name=note]').fill('Браузераар зассан');await layouts(seller.page,'listing-form');await seller.page.getByRole('button',{name:'Хадгалах',exact:true}).click();await seller.page.getByRole('heading',{name:title,exact:true}).waitFor();
 await customer.page.setViewportSize({width:390,height:1000});await customer.page.goto(base+'/#/products/'+listing.id,{waitUntil:'networkidle'});await customer.page.locator('.checkout-panel form').waitFor();
 await customer.page.selectOption('.checkout-panel [name=fulfillment]','delivery');
 for(const [name,value] of Object.entries({contactName:'Хэрэглэгч',contactPhone:'99112233',address:'Улаанбаатар, байр 1'}))await customer.page.locator(`.checkout-panel [name=${name}]`).fill(value);
 assert.match(await customer.page.locator('.checkout-panel .price').textContent(),/1,015,001/);
 await layouts(customer.page,'checkout');await customer.page.setViewportSize({width:390,height:1000});
 await customer.page.getByRole('button',{name:'Захиалгын хүсэлт илгээх',exact:true}).click();await customer.page.getByText('Захиалгын хүсэлт хадгалагдлаа',{exact:true}).waitFor();
 const order=(await customer.call('/api/orders/me')).data.orders[0];assert.equal(order.total,1015001);assert.equal(order.payment_status,'unpaid');assert.equal((await other.call('/api/orders/me')).data.orders.length,0);
 await customer.page.goto(base+'/#/orders',{waitUntil:'networkidle'});await customer.page.locator('[data-order-id]').waitFor();await customer.page.screenshot({path:'test-results/marketplace/orders-390.png',fullPage:true});passed.push('Customer checkout, exact integer total and private persistent order');
 await seller.page.goto(base+'/#/seller/orders',{waitUntil:'networkidle'});
 for(const [action,status] of [['Баталгаажуулах','Баталгаажсан'],['Бэлэн болгох','Бэлэн'],['Хүргэлтэд гаргах','Хүргэлтэд гарсан'],['Хүлээлгэн өгсөн','Хүлээлгэн өгсөн']]){await seller.page.getByRole('button',{name:action,exact:true}).click();await seller.page.locator('[data-order-id] .status-pill').filter({hasText:new RegExp('^'+status+'$')}).waitFor()}
 assert.equal((await customer.call('/api/orders/me')).data.orders[0].status,'completed');passed.push('Seller fulfillment state machine');
 await seller.page.screenshot({path:'test-results/marketplace/seller-orders-1440.png',fullPage:true});
 // Real workerd/D1 concurrent requests, idempotency and cancellation.
 const current=(await seller.call('/api/seller/listings/'+listing.id)).data.listing;
 const payload={title,category:'cow',weightKg:250,ageMonths:36,locality:'Төв, Сум',note:'Тест',image:current.image,stockUnits:2,pickup:true,delivery:true,deliveryFee:15000,status:'published',variants:[{code:'whole',price:1000001},{code:'half',price:550001}],version:current.version};
 assert.equal((await seller.call('/api/seller/listings/'+listing.id,payload,'PUT')).status,200);
 // Lose two responses AFTER D1 commits. The same live form must replay one
 // order, and reload must require checking history before starting another.
 await customer.page.goto(base+'/#/products/'+listing.id,{waitUntil:'networkidle'});
 await customer.page.locator('.checkout-panel form').waitFor();
 await customer.page.selectOption('.checkout-panel [name=fulfillment]','pickup');
 await customer.page.locator('.checkout-panel [name=contactName]').fill('Retry customer');
 await customer.page.locator('.checkout-panel [name=contactPhone]').fill('99112233');
 const lost=[];await customer.page.route('**/api/orders',async route=>{
  const response=await route.fetch();assert.ok([200,201].includes(response.status()));lost.push((await response.json()).order.id);await route.abort('failed');
 });
 for(let attempt=0;attempt<2;attempt++){
  await customer.page.locator('.checkout-panel button[type=submit]').click();
  await customer.page.getByText('Сүлжээний холболтоо шалгаад дахин оролдоно уу.',{exact:true}).waitFor();
  await customer.page.waitForFunction(()=>!document.querySelector('.checkout-panel button[type=submit]').disabled);
 }
 await customer.page.unroute('**/api/orders');assert.equal(lost.length,2);assert.equal(lost[0],lost[1]);
 await customer.page.reload({waitUntil:'networkidle'});
 await customer.page.getByRole('button',{name:'Захиалгаа шалгасан. Шинэ хүсэлт эхлүүлэх',exact:true}).waitFor();
 assert.equal(await customer.page.locator('.checkout-panel form').count(),0);
 assert.equal((await customer.call('/api/orders/me')).data.orders.filter(o=>o.id===lost[0]).length,1);
 assert.equal((await customer.call('/api/orders/'+lost[0],{status:'cancelled',expectedStatus:'pending_confirmation'},'PATCH')).status,200);
 await customer.page.getByRole('button',{name:'Захиалгаа шалгасан. Шинэ хүсэлт эхлүүлэх',exact:true}).click();await customer.page.locator('.checkout-panel form').waitFor();
 passed.push('Lost responses retry one order; reload blocks silent resubmission');
 const option=(await customer.call('/api/products/'+listing.id+'/purchase-options')).data.options[0];
 const data={productId:listing.id,variant:'whole',quantity:1,version:option.version,fulfillment:'pickup',contactName:'Тест',contactPhone:'99112233',address:''},key=crypto.randomUUID();
 const raced=await Promise.all([customer.call('/api/orders',data,'POST',{'Idempotency-Key':key}),other.call('/api/orders',{...data,variant:'half'},'POST',{'Idempotency-Key':crypto.randomUUID()})]);assert.deepEqual(raced.map(r=>r.status).sort(),[201,409]);
 if(raced[0].status===201){const retry=await customer.call('/api/orders',data,'POST',{'Idempotency-Key':key});assert.equal(retry.data.order.id,raced[0].data.order.id);}
 const winner=raced.find(r=>r.status===201).data.order;
 assert.equal((await seller.call('/api/seller/orders/'+winner.id,{status:'cancelled',expectedStatus:'pending_confirmation'},'PATCH')).status,200);
 assert.equal((await seller.call('/api/seller/listings/'+listing.id)).data.listing.stock_units,2);passed.push('Concurrent D1 stock allocation, retry and cancellation/restocking');
 await admin.page.reload({waitUntil:'networkidle'});await admin.page.locator('article').filter({has:admin.page.getByRole('heading',{name:title,exact:true})}).getByRole('button',{name:'Нийтэд харагдахыг хаах'}).click();
 await admin.page.locator('article').filter({has:admin.page.getByRole('heading',{name:title,exact:true})}).getByRole('button',{name:'Хязгаарлалт цуцлах'}).waitFor();assert.equal((await customer.call('/api/products/'+listing.id)).status,404);passed.push('Admin moderation removes public listing');
 assert.deepEqual(errors,[]);fs.writeFileSync('test-results/marketplace/report.json',JSON.stringify({passed,errors},null,2));console.log('PASS',passed.length,'real Worker/D1 marketplace groups');
}finally{if(created.length)sql(`UPDATE products SET status='archived' WHERE id IN (${created.join(',')})`);await browser.close()}
