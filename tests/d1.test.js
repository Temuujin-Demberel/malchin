import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {handleAPI} from '../worker/index.js';
import {loadCatalog,getProducts} from '../src/modules/catalog/client/index.js';

/** SQLite exercises real SQL/constraints; Wrangler/browser checks exercise the D1 runtime. */
function database(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const file of fs.readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const binding={prepare(sql){return {bind(...args){return {async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)||null}}}}}};
 return {db,env:{DB:binding}};
}
const req=(path,method='GET')=>new Request('https://malchin.test'+path,{method});
test('D1 catalog SQL supports pagination and public seller joins',async()=>{
 const {db,env}=database();try{
  const first=await (await handleAPI(req('/api/products?limit=2'),env)).json();assert.deepEqual(first.products.map(p=>p.id),[1,2]);assert.equal(first.nextCursor,2);assert.equal(first.products[0].seller,'Бат-Эрдэнэ');
  assert.equal(first.products[0].isSample,1);assert.equal(first.products[0].sellerIsSample,1);
  const second=await (await handleAPI(req('/api/products?limit=2&cursor=2'),env)).json();assert.deepEqual(second.products.map(p=>p.id),[3,4]);assert.equal(second.nextCursor,null);
  const seller=await (await handleAPI(req('/api/sellers/1'),env)).json();assert.equal(seller.seller.location,'Хөвсгөл');assert.equal('phone' in seller.seller,false);
  db.prepare('UPDATE products SET price=? WHERE id=?').run(12345,1);const detail=await (await handleAPI(req('/api/products/1'),env)).json();assert.equal(detail.product.price,12345);
 }finally{db.close()}
});
test('Unpublished products/private sellers are never exposed and invalid writes are rejected',async()=>{
 const {db,env}=database();try{
  db.exec("UPDATE products SET status='draft' WHERE id=1;UPDATE sellers SET is_public=0 WHERE id=2");
  const result=await (await handleAPI(req('/api/products'),env)).json();assert.deepEqual(result.products.map(p=>p.id),[3,4]);
  for(const url of ['/api/products/1','/api/products/2','/api/sellers/2','/api/products/999'])assert.equal((await handleAPI(req(url),env)).status,404);
  for(const method of ['POST','PUT','PATCH','DELETE'])assert.equal((await handleAPI(req('/api/products',method),env)).status,405);
  assert.throws(()=>db.prepare('UPDATE products SET price=? WHERE id=3').run(-1));
  assert.throws(()=>db.prepare('UPDATE products SET seller_id=999 WHERE id=3').run());
 }finally{db.close()}
});
test('API rejects malformed pagination and fails closed when D1 is unavailable',async()=>{
 const {db,env}=database();try{
  for(const suffix of ['limit=0','limit=101','limit=1%20OR%201%3D1','cursor=-1','cursor=1.2'])assert.equal((await handleAPI(req('/api/products?'+suffix),env)).status,400);
  assert.equal((await handleAPI(req('/api/products'),{})).status,503);
  assert.equal((await handleAPI(req('/api/anything'),env)).status,404);
  assert.equal(await (await handleAPI(req('/api/products','HEAD'),env)).text(),'');
  assert.equal((await handleAPI(req('/api/products'),{DB:{prepare(){throw new Error('private database details')}}})).status,503);
 }finally{db.close()}
});
test('Client publishes only a complete valid API snapshot and preserves last state on failure',async()=>{
 const {db,env}=database();try{
  const loaded=await loadCatalog({fetcher:url=>handleAPI(req(url),env)});assert.equal(getProducts().length,4);
  loaded.pop();assert.equal(getProducts().length,4);assert.throws(()=>{loaded[0].price=1},TypeError);
  const before=JSON.stringify(getProducts());
  await assert.rejects(loadCatalog({fetcher:async()=>new Response('unavailable',{status:503})}),/catalog_unavailable/);assert.equal(JSON.stringify(getProducts()),before);
  await assert.rejects(loadCatalog({fetcher:async()=>Response.json({products:[],nextCursor:0})}),/invalid_cursor/);
  const abort=new AbortController();abort.abort();await assert.rejects(loadCatalog({signal:abort.signal,fetcher:url=>handleAPI(req(url),env)}),{name:'AbortError'});
  db.exec('DELETE FROM products');await loadCatalog({fetcher:url=>handleAPI(req(url),env)});assert.equal(getProducts().length,0);
 }finally{db.close()}
});
