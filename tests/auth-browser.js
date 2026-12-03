import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL;assert.ok(base&&['localhost','127.0.0.1'].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
fs.mkdirSync('test-results/auth',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const email=`browser-${crypto.randomUUID()}@example.mn`,password='Local integration password!';
 await page.goto(base+'/#/account',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Шинээр бүртгүүлэх',exact:true}).click();
 for(const [key,value] of Object.entries({name:'Өлзийбаяр',email,password}))await page.locator(`[name=${key}]`).fill(value);
 await page.getByRole('button',{name:'Бүртгүүлэх',exact:true}).click();await page.getByText('Имэйл баталгаажаагүй',{exact:true}).waitFor();
 const cookie=(await page.context().cookies()).find(c=>c.name==='malchin_local');assert.ok(cookie.httpOnly);assert.equal(cookie.sameSite,'Lax');
 await page.reload({waitUntil:'networkidle'});await page.getByText(email,{exact:true}).waitFor();
 const delivery=page.waitForResponse(r=>r.url().endsWith('/api/auth/send-verification'));
 await page.getByRole('button',{name:'Баталгаажуулах имэйл авах'}).click();const mail=(await (await delivery).json()).testDelivery;assert.ok(mail,'Run the Worker with explicit local email test transport');
 await page.goto(mail.text.split('\n')[0]);await page.getByRole('button',{name:'Баталгаажуулах',exact:true}).click();await page.locator('input[name=email]').waitFor();
 await page.locator('[name=email]').fill(email);await page.locator('[name=password]').fill(password);await page.getByRole('button',{name:'Нэвтрэх',exact:true}).click();await page.getByText('Имэйл баталгаажсан',{exact:true}).waitFor();
 await page.locator('#page-content a[href="#/sell"]').click();await page.locator('.registration-form').waitFor();
 for(const [key,value] of Object.entries({phone:'99112233',province:'Архангай',district:'Цэнхэр'}))await page.locator(`[name=${key}]`).fill(value);
 await page.getByRole('button',{name:'Хүсэлт илгээх'}).click();await page.getByText('Хүсэлт хүлээн авлаа',{exact:true}).waitFor();
 await page.reload({waitUntil:'networkidle'});await page.getByText('Хүсэлт хүлээн авлаа',{exact:true}).waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'test-results/auth/seller-pending-390.png',fullPage:true});
 assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('99112233')),false);
 await page.goto(base+'/#/account');await page.getByRole('button',{name:'Гарах',exact:true}).click();await page.locator('input[name=email]').waitFor();
 assert.equal((await page.request.get(base+'/api/seller-applications/me')).status(),401);
 assert.deepEqual(errors,[]);console.log('PASS real Worker/browser registration, cookie, persistence, verification, login, pending onboarding and logout');
}finally{await browser.close()}
