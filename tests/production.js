import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||(process.platform==='win32'?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined)});
const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('response',response=>{if(response.status()>=400)errors.push(response.url())});
try{
 for(const route of ['/','/products','/products/1','/saved','/orders','/sell']){
  await page.goto((process.env.BASE_URL||'http://127.0.0.1:4175')+'/#'+route,{waitUntil:'networkidle'});
  await page.locator(route==='/'?'#hero-title':'#page-content h1').waitFor();
  for(const image of await page.locator('img:visible').all()){await image.scrollIntoViewIfNeeded();await image.evaluate(image=>image.decode());assert.ok(await image.evaluate(image=>image.naturalWidth>0))}
  console.log('PASS production',route);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
