import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {database} from './helpers/database.js';
import worker,{handleAPI} from '../worker/index.js';
import {cleanupPhotos} from '../src/modules/catalog/server/index.js';
import {sanitizeJPEG} from '../src/modules/catalog/server/jpeg.js';
const jpeg=new Uint8Array(fs.readFileSync(new URL('./fixtures/listing-photo.jpg',import.meta.url)));
const product={title:'Photo test listing',category:'dairy',weightKg:1,ageMonths:0,locality:'Төв, Сум',note:'Photo test',stockUnits:10,pickup:true,delivery:false,deliveryFee:0,status:'published',variants:[{code:'unit',price:25000}]};
function fixture(){
 const f=database(),objects=new Map();let puts=0;
 f.env.MEDIA={async put(key,bytes){puts++;objects.set(key,new Uint8Array(bytes));return {}},async get(key){const b=objects.get(key);return b?{body:new Response(b).body,size:b.length}:null},async head(key){const b=objects.get(key);return b?{size:b.length}:null},async delete(key){objects.delete(key)}};
 function actor({seller=false,verified=true}={}){
  const id=crypto.randomUUID(),token=randomBytes(32).toString('hex');f.db.prepare('INSERT INTO users(id,login_identifier,name,password_hash,email_verified) VALUES(?,?,?,?,?)').run(id,id+'@example.mn','Test','fixture',Number(verified));f.db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),id,Math.floor(Date.now()/1000)+3600);
  let sellerId;if(seller){const application=crypto.randomUUID();f.db.prepare("INSERT INTO seller_applications(id,user_id,name,phone,province,district,category,status) VALUES(?,?,'Test','99112233','Төв','Сум','dairy','approved')").run(application,id);sellerId=Number(f.db.prepare("INSERT INTO sellers(name,initials,location,is_sample,is_public) VALUES('Test','T','Төв',0,1)").run().lastInsertRowid);f.db.prepare('INSERT INTO seller_memberships(user_id,seller_id,application_id) VALUES(?,?,?)').run(id,sellerId,application)}
  return {id,sellerId,call:(path,options={})=>call(path,{...options,headers:{Cookie:'__Host-malchin='+token,...options.headers}})};
 }
 async function call(path,{method='GET',data,bytes,headers={}}={}){return handleAPI(new Request(f.env.AUTH_ORIGIN+path,{method,headers:{Origin:f.env.AUTH_ORIGIN,'Content-Type':bytes?'image/jpeg':'application/json',...headers},...(data?{body:JSON.stringify(data)}:bytes?{body:bytes}:{})}),f.env)}
 const upload=(a,bytes=jpeg,key=crypto.randomUUID(),headers={})=>a.call('/api/seller/photos',{method:'POST',bytes,headers:{'Idempotency-Key':key,...headers}});
 return {...f,objects,actor,call,upload,get puts(){return puts}};
}
test('Photo upload enforces session, verification, seller approval, CSRF, type and streaming size',async()=>{
 const f=fixture();try{
  const seller=f.actor({seller:true}),customer=f.actor(),unverified=f.actor({seller:true,verified:false});
  assert.equal((await f.call('/api/seller/photos',{method:'POST',bytes:jpeg})).status,401);
  assert.equal((await f.upload(customer)).status,403);assert.equal((await f.upload(unverified)).status,403);
  assert.equal((await f.upload(seller,jpeg,crypto.randomUUID(),{Origin:'https://evil.test'})).status,403);
  for(const bytes of [new TextEncoder().encode('<svg onload="alert(1)"/>'),jpeg.slice(0,-2),new Uint8Array([...jpeg,0])])assert.equal((await f.upload(seller,bytes)).status,415);
  assert.equal((await f.upload(seller,jpeg,crypto.randomUUID(),{'Content-Type':'text/html'})).status,415);
  assert.equal((await f.upload(seller,new Uint8Array(5242881))).status,413);
  assert.equal(f.objects.size,0);
 }finally{f.db.close()}
});
test('Photo retries reuse one object; metadata is stripped and draft reads remain private',async()=>{
 const f=fixture();try{
  const seller=f.actor({seller:true}),other=f.actor({seller:true}),key=crypto.randomUUID();
  const metadata=new TextEncoder().encode('EXIF GPS private location'),app=new Uint8Array([255,225,0,metadata.length+2,...metadata]),input=new Uint8Array([...jpeg.slice(0,2),...app,...jpeg.slice(2)]);
  const r=await f.upload(seller,input,key);assert.equal(r.status,201);const {photo}=await r.json();assert.equal((await f.upload(seller,input,key)).status,201);assert.equal(f.puts,1);
  assert.ok(!Buffer.from([...f.objects.values()][0]).includes(Buffer.from(metadata)));
  assert.equal((await f.call(photo.url)).status,404);assert.equal((await other.call(photo.url)).status,404);assert.equal((await seller.call(photo.url)).status,200);
  assert.equal((await seller.call(photo.url,{method:'HEAD'})).status,200);assert.equal(await (await seller.call(photo.url,{method:'HEAD'})).text(),'');
  assert.equal((await f.upload(other,input,key)).status,409);
  const different=jpeg.slice();different[different.length-3]^=1;assert.equal((await f.upload(seller,different,key)).status,409);
  const result=await worker.fetch(new Request(f.env.AUTH_ORIGIN+photo.url),f.env);assert.equal(result.status,404);assert.match(result.headers.get('Content-Security-Policy'),/sandbox/);
 }finally{f.db.close()}
});
test('Listing attachment protects ownership and public visibility; replacement cleans only unreferenced images',async()=>{
 const f=fixture();try{
  const seller=f.actor({seller:true}),other=f.actor({seller:true}),{photo}=await (await f.upload(seller)).json();
  assert.equal((await other.call('/api/seller/listings',{method:'POST',data:{...product,image:photo.url}})).status,409);
  const create=await seller.call('/api/seller/listings',{method:'POST',data:{...product,image:photo.url}});assert.equal(create.status,201);let {listing}=await create.json();
  assert.equal((await f.call(photo.url)).status,200);assert.equal((await f.call(photo.url)).headers.get('Cache-Control'),'private, no-store');
  assert.equal((await seller.call('/api/seller/photos/'+photo.id,{method:'DELETE'})).status,409);
  assert.throws(()=>f.db.prepare("UPDATE listing_photos SET state='deleting' WHERE id=?").run(photo.id),/photo_attached/);
  assert.throws(()=>f.db.prepare('DELETE FROM listing_photos WHERE id=?').run(photo.id),/photo_attached/);
  for(const [sql,value] of [['UPDATE products SET status=? WHERE id=?','draft'],['UPDATE products SET moderated=? WHERE id=?',1]]){
   f.db.prepare(sql).run(value,listing.id);assert.equal((await f.call(photo.url)).status,404);assert.equal((await seller.call(photo.url)).status,200);f.db.prepare("UPDATE products SET status='published',moderated=0 WHERE id=?").run(listing.id);
  }
  f.db.prepare('UPDATE sellers SET is_public=0 WHERE id=?').run(seller.sellerId);assert.equal((await f.call(photo.url)).status,404);f.db.prepare('UPDATE sellers SET is_public=1 WHERE id=?').run(seller.sellerId);
  const shared=(await (await seller.call('/api/seller/listings',{method:'POST',data:{...product,image:photo.url}})).json()).listing;
  const replacement={...product,image:'/images/marketplace/product-aaruul.webp',version:listing.version};assert.equal((await seller.call('/api/seller/listings/'+listing.id,{method:'PUT',data:replacement})).status,200);
  await cleanupPhotos(f.env);assert.equal(f.objects.size,1,'Shared image still referenced');
  assert.equal((await seller.call('/api/seller/listings/'+shared.id,{method:'PUT',data:{...replacement,version:shared.version}})).status,200);
  const remove=f.env.MEDIA.delete;f.env.MEDIA.delete=async()=>{throw new Error('R2 outage')};await cleanupPhotos(f.env);assert.equal(f.db.prepare('SELECT state FROM listing_photos').get().state,'deleting');
  f.env.MEDIA.delete=remove;await cleanupPhotos(f.env);assert.equal(f.objects.size,0);assert.equal((await f.call(photo.url)).status,404);assert.equal(f.db.prepare('SELECT state FROM listing_photos').get().state,'deleted');
  assert.equal((await seller.call('/api/seller/listings',{method:'POST',data:{...product,image:photo.url}})).status,409);
 }finally{f.db.close()}
});
test('Upload failures, concurrent retries, expiry and late writes reconcile without public orphan objects',async()=>{
 const f=fixture();try{
  const seller=f.actor({seller:true}),put=f.env.MEDIA.put;
  f.env.MEDIA.put=async()=>{throw new Error('R2 unavailable')};assert.equal((await f.upload(seller)).status,503);assert.equal(f.db.prepare("SELECT count(*) n FROM listing_photos WHERE state='ready'").get().n,0);
  let release,started;const start=new Promise(resolve=>started=resolve);f.env.MEDIA.put=async(...args)=>{started();await new Promise(resolve=>release=resolve);return put(...args)};
  const key=crypto.randomUUID(),first=f.upload(seller,jpeg,key);await start;assert.equal((await f.upload(seller,jpeg,key)).status,409);
  f.db.prepare('UPDATE listing_photos SET created_at=0 WHERE id=?').run(key);await cleanupPhotos(f.env);release();assert.equal((await first).status,409);assert.equal(f.objects.size,0);
  f.env.MEDIA.put=put;const {photo}=await (await f.upload(seller)).json();f.db.prepare('UPDATE listing_photos SET created_at=0 WHERE id=?').run(photo.id);await cleanupPhotos(f.env);assert.equal(f.objects.size,0);
  f.db.exec("UPDATE listing_photos SET deleted_at=0 WHERE state='deleted'");await cleanupPhotos(f.env);assert.equal(f.db.prepare('SELECT count(*) n FROM listing_photos').get().n,0);
  const key2=crypto.randomUUID(),prepare=f.env.DB.prepare;let lost=true;
  f.env.DB.prepare=sql=>{const stmt=prepare(sql);if(!sql.startsWith("UPDATE listing_photos SET state='ready'"))return stmt;return {bind(...args){const bound=stmt.bind(...args);return {...bound,async first(){const r=await bound.first();if(lost){lost=false;throw new Error('Lost D1 response')}return r}}}}};
  assert.equal((await f.upload(seller,jpeg,key2)).status,201);assert.equal(f.objects.size,1);
 }finally{f.db.close()}
});
test('Photo rate and pending quotas are bounded; oversized JPEG dimensions are rejected',async()=>{
 const f=fixture();try{
  const seller=f.actor({seller:true});f.db.prepare('INSERT INTO photo_upload_limits VALUES(?,30,?)').run(seller.sellerId,Math.floor(Date.now()/1000)+900);assert.equal((await f.upload(seller)).status,429);
  const bad=jpeg.slice();for(let i=0;i<bad.length-8;i++)if(bad[i]===255&&[192,194].includes(bad[i+1])){bad[i+5]=255;bad[i+6]=255;break}assert.throws(()=>sanitizeJPEG(bad),/invalid_photo/);
  f.db.exec('DELETE FROM photo_upload_limits');for(let i=0;i<20;i++)assert.equal((await f.upload(seller)).status,201);assert.equal((await f.upload(seller)).status,409);
 }finally{f.db.close()}
});
