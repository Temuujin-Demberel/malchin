import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL;
assert.ok(base && ['localhost','127.0.0.1'].includes(new URL(base).hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
fs.mkdirSync('test-results/navigation',{recursive:true});
let checks=0;
try {
 const page=await browser.newPage();
 for(const width of [360,390,768,1280,1440]) {
  await page.setViewportSize({width,height:1000});await page.goto(base,{waitUntil:'networkidle'});
  const head=page.locator('#top'),mobile=head.locator('.mobile-menu'),toggle=head.locator('.nav-toggle');
  if(await mobile.isVisible())await mobile.click();
  await toggle.focus();await page.keyboard.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  if(await mobile.isVisible())await mobile.click();
  await toggle.click();await page.mouse.click(2,950);assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  if(await mobile.isVisible())await mobile.click();
  await toggle.press('Space');await head.locator('.nav-options a[href="#/products?category=dairy"]').click();
  await page.locator('mc-product-card').waitFor();assert.equal(await page.locator('mc-product-card').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('#page-header .nav-toggle').evaluate(n=>getComputedStyle(n).fontWeight),'700');
  await page.screenshot({path:`test-results/navigation/catalog-${width}.png`,fullPage:true});checks++;
 }
 const touch=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}}),mobilePage=await touch.newPage();
 await mobilePage.goto(base,{waitUntil:'networkidle'});await mobilePage.locator('#top .mobile-menu').tap();await mobilePage.locator('#top .nav-toggle').tap();await mobilePage.locator('#top .nav-options a[href="#/products?category=dairy"]').tap();await mobilePage.locator('mc-product-card').waitFor();assert.equal(await mobilePage.locator('#page-header .mobile-menu').getAttribute('aria-expanded'),'false');
 await mobilePage.emulateMedia({reducedMotion:'reduce'});assert.equal(await mobilePage.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');await touch.close();
 console.log('PASS navigation keyboard, click, outside dismissal, route closure and layout:',checks,'widths; mobile touch and reduced motion');
} finally {await browser.close()}
