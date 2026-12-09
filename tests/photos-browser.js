import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL;assert.ok(base&&['127.0.0.1','localhost'].includes(new URL(base).hostname),'Local server only');
const credentials=Object.fromEntries(fs.readFileSync('.wrangler/.env.local-test-users','utf8').split(/\r?\n/).filter(s=>s&&!s.startsWith('#')).map(s=>[s.slice(0,s.indexOf('=')),s.slice(s.indexOf('=')+1)]));assert.equal(base,credentials.LOCAL_TEST_ORIGIN);
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}),context=await browser.newContext(),guest=await browser.newContext(),page=await context.newPage(),errors=[],passed=[];
const output='test-results/photos';fs.mkdirSync(output,{recursive:true});page.on('pageerror',e=>errors.push(e.message));let listingId;
const call=(path,data,method=data?'POST':'GET')=>context.request.fetch(base+path,{method,headers:{Origin:base},...(data?{data}:{})});
const getListing=async()=>(await (await call('/api/seller/listings/'+listingId)).json()).listing;
async function save(){await page.getByRole('button',{name:'Хадгалах',exact:true}).click()}
async function editor(){await page.goto(base+'/#/seller/listings',{waitUntil:'networkidle'});await page.locator('.listing-card').filter({has:page.getByRole('heading',{name:title,exact:true})}).getByRole('button',{name:'Засах',exact:true}).click();await page.locator('.photo-editor').waitFor()}
async function ready(){await page.getByText('Зураг бэлэн. Хадгалах товчийг дарна уу.',{exact:true}).waitFor()}
const title='LOCAL PHOTO TEST '+crypto.randomUUID();
try{
 assert.equal((await call('/api/auth/login',{phone:credentials.SELLER_PHONE,password:credentials.SELLER_PASSWORD})).status(),200);
 await page.goto(base+'/#/seller/listings',{waitUntil:'networkidle'});await page.getByRole('button',{name:'Шинэ зар',exact:true}).click();
 await page.selectOption('[name=category]','dairy');for(const [name,value] of Object.entries({title,locality:'Төв, Сум',weightKg:'1',stockUnits:'4',unit:'25000'}))await page.locator(`[name=${name}]`).fill(value);
 await page.locator('[name=photoFile]').setInputFiles({name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});assert.equal(await page.locator('[name=photoFile]').evaluate(el=>el.validity.customError),true);await page.getByRole('button',{name:'Сонгосон зургийг болих',exact:true}).click();
 await page.locator('[name=photoFile]').setInputFiles('tests/fixtures/listing-photo.jpg');await ready();
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if([390,1440].includes(width))await page.screenshot({path:`${output}/upload-${width}.png`,fullPage:true})}
 let lost=true;const ids=[];
 await page.route('**/api/seller/photos',async route=>{const response=await route.fetch();assert.equal(response.status(),201);ids.push((await response.json()).photo.id);if(lost){lost=false;await route.abort('failed')}else await route.fulfill({response})});
 await save();await page.getByText('Сүлжээний холболтоо шалгаад дахин оролдоно уу.',{exact:true}).waitFor();
 let failedSave=true;await page.route('**/api/seller/listings',async route=>{if(route.request().method()==='POST'&&failedSave){failedSave=false;await route.fulfill({status:503,json:{error:'service_unavailable'}})}else await route.continue()});
 await save();await page.locator('.form-feedback').filter({hasText:/Локал API|Үйлчилгээ/}).waitFor();await save();await page.getByRole('heading',{name:title,exact:true}).waitFor();
 await page.unroute('**/api/seller/photos');await page.unroute('**/api/seller/listings');assert.equal(ids.length,3);assert.equal(new Set(ids).size,1);
 const listings=(await (await call('/api/seller/listings')).json()).listings;const listing=listings.find(p=>p.title===title);assert.ok(listing);listingId=listing.id;assert.equal(listing.status,'draft');assert.equal(listings.filter(p=>p.title===title).length,1);
 assert.equal((await guest.request.get(base+listing.image)).status(),404);assert.equal((await context.request.get(base+listing.image)).status(),200);
 passed.push('File validation, responsive preview, lost upload replay and failed listing-save recovery without duplicate uploads');
 await page.reload({waitUntil:'networkidle'});await editor();assert.equal(await page.locator('[name=image]').inputValue(),listing.image);await page.selectOption('[name=status]','published');await save();await page.getByRole('heading',{name:title,exact:true}).waitFor();
 const publicPhoto=await guest.request.get(base+listing.image);assert.equal(publicPhoto.status(),200);assert.equal(publicPhoto.headers()['content-type'],'image/jpeg');assert.equal(publicPhoto.headers()['cache-control'],'private, no-store');
 const customerPage=await guest.newPage();await customerPage.goto(base+'/#/products/'+listingId,{waitUntil:'networkidle'});await customerPage.locator('.detail-photo').evaluate(img=>img.decode());assert.equal(await customerPage.locator('.detail-photo').getAttribute('src'),listing.image);await customerPage.screenshot({path:output+'/public-photo.png',fullPage:true});
 passed.push('Draft privacy, reload persistence and real published photo on product detail');
 await editor();const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=3200;canvas.height=1600;const c=canvas.getContext('2d');c.fillStyle='#1c5865';c.fillRect(0,0,3200,1600);return canvas.toDataURL('image/png').split(',')[1]});
 await page.locator('[name=photoFile]').setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await ready();
 const expiredKeys=[];await page.route('**/api/seller/photos',async route=>{expiredKeys.push(route.request().headers()['idempotency-key']);if(expiredKeys.length===1)await route.fulfill({status:409,json:{error:'photo_unavailable'}});else await route.continue()});
 await save();await page.getByRole('heading',{name:title,exact:true}).waitFor();await page.unroute('**/api/seller/photos');assert.equal(expiredKeys.length,2);assert.notEqual(expiredKeys[0],expiredKeys[1]);const replaced=await getListing();assert.notEqual(replaced.image,listing.image);assert.equal((await guest.request.get(base+listing.image)).status(),404);
 await customerPage.reload({waitUntil:'networkidle'});await customerPage.locator('.detail-photo').evaluate(img=>img.decode());assert.equal(await customerPage.locator('.detail-photo').evaluate(img=>img.naturalWidth),2048);
 await editor();await page.selectOption('[name=status]','draft');await save();await page.getByRole('heading',{name:title,exact:true}).waitFor();assert.equal((await guest.request.get(base+replaced.image)).status(),404);assert.equal((await context.request.get(base+replaced.image)).status(),200);
 await editor();await page.selectOption('[name=image]','/images/marketplace/product-aaruul.webp');await save();await page.getByRole('heading',{name:title,exact:true}).waitFor();assert.equal((await context.request.get(base+replaced.image)).status(),404);
 passed.push('PNG normalization/resizing, replacement, unpublishing and photo removal');
 assert.deepEqual(errors,[]);fs.writeFileSync(output+'/report.json',JSON.stringify({passed,errors},null,2));console.log('PASS',passed.length,'local D1/R2 photo browser groups');
}catch(error){await page.screenshot({path:output+'/failure.png',fullPage:true});throw error}
finally{
 if(listingId){const p=await getListing();await call('/api/seller/listings/'+listingId,{...productPayload(p),status:'archived',image:'/images/marketplace/product-aaruul.webp'},'PUT')}
 await browser.close();
}
function productPayload(p){return {title:p.title,category:p.category,weightKg:p.weight_kg,ageMonths:p.age_months,locality:p.locality,note:p.note,image:p.image,stockUnits:p.stock_units,pickup:!!p.pickup_enabled,delivery:!!p.delivery_enabled,deliveryFee:p.delivery_fee,status:p.status,variants:p.variants.map(v=>({code:v.code,price:v.price})),version:p.version}}
