import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const base=process.env.BASE_URL||'http://127.0.0.1:8787';
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||(process.platform==='win32'?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});
const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
const sql=command=>execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','malchin-catalog','--local',...(process.env.D1_TEST_STATE?['--persist-to',process.env.D1_TEST_STATE]:[]),'--command',command],{stdio:'pipe'});
try{
 const first=await (await fetch(base+'/api/products?limit=2')).json();assert.equal(first.products.length,2);assert.equal(first.nextCursor,2);
 const seller=await (await fetch(base+'/api/sellers/1')).json();assert.equal(seller.seller.name,'Бат-Эрдэнэ');
 assert.equal((await fetch(base+'/api/products',{method:'POST',body:'{}'})).status,405);
 assert.equal((await fetch(base+'/api/products?cursor=1%20OR%201=1')).status,400);
 assert.equal((await fetch(base+'/api/missing')).status,404);
 console.log('PASS D1 runtime API, pagination, seller data, validation, read-only methods');
 // Mutations are permitted ONLY on the local test database, then always restored.
 if(new URL(base).hostname==='127.0.0.1'){
  try{
   sql("UPDATE products SET price=12345 WHERE id=1; UPDATE sellers SET name='D1 test seller' WHERE id=1;");
   await page.goto(base+'/#/products/1',{waitUntil:'networkidle'});
   assert.match(await page.locator('.detail-summary').textContent(),/12,345/);assert.match(await page.locator('.seller-profile').textContent(),/D1 test seller/);
   await page.goto(base,{waitUntil:'networkidle'});assert.equal(await page.locator('#landing-page .product-card .price').first().textContent(),'12,345 ₮');
   assert.match(await page.locator('#landing-page .seller-name').first().textContent(),/D1 test seller/);
   console.log('PASS database edits reach API, product details, seller profile and approved landing cards');
  }finally{sql("UPDATE products SET price=2800000 WHERE id=1; UPDATE sellers SET name='Бат-Эрдэнэ' WHERE id=1;")}
 }
 // A database/API outage must show a retry state instead of invented fallback listings.
 await page.route('**/api/products?**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"catalog_unavailable"}'}));
 await page.goto(base+'/#/products',{waitUntil:'networkidle'});await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('#page-content h1').textContent(),'Бүтээгдэхүүн ачаалж чадсангүй');assert.equal(await page.locator('mc-product-card').count(),0);
 await page.unroute('**/api/products?**');await page.locator('#page-content .btn-primary').click();await page.locator('mc-product-card').first().waitFor();assert.equal(await page.locator('mc-product-card').count(),4);
 console.log('PASS API outage has explicit error state; retry loads D1 without losing navigation');
 await page.route('**/api/products?**',route=>route.fulfill({status:200,contentType:'application/json',body:'{"products":[],"nextCursor":null}'}));
 await page.goto(base+'/#/products',{waitUntil:'networkidle'});await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('mc-product-card').count(),0);assert.equal(await page.locator('mc-product-list .empty-state').isVisible(),true);
 await page.goto(base+'/#/',{waitUntil:'networkidle'});await page.locator('#landing-page .filter-tabs button').first().click();assert.equal(await page.locator('#landing-page .product-card:visible').count(),0);
 console.log('PASS empty database renders an empty catalog and homepage filters cannot reveal missing listings');
 assert.deepEqual(errors,[]);
 fs.mkdirSync('test-results/d1',{recursive:true});fs.writeFileSync('test-results/d1/report.json',JSON.stringify({base,verifiedAt:new Date().toISOString(),passed:true,errors},null,2));
}finally{await browser.close()}
