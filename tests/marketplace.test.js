import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {handleAPI} from '../worker/index.js';
import {database} from './helpers/database.js';
function actor(db,env,{admin=false,seller=false}={}){
 const id=crypto.randomUUID(),token=randomBytes(32).toString('hex');db.prepare('INSERT INTO users(id,login_identifier,name,password_hash,email_verified,role) VALUES(?,?,?,?,1,?)').run(id,id+'@example.mn','Тест','test-only',admin?'admin':'customer');db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),id,Math.floor(Date.now()/1000)+3600);
 let sellerId;if(seller){const application=crypto.randomUUID();db.prepare("INSERT INTO seller_applications(id,user_id,name,phone,province,district,category,status) VALUES(?,?,'Тест','99112233','Төв','Сум','cow','approved')").run(application,id);sellerId=Number(db.prepare("INSERT INTO sellers(name,initials,location,is_sample,is_public) VALUES('Тест','Т','Төв',0,1)").run().lastInsertRowid);db.prepare('INSERT INTO seller_memberships(user_id,seller_id,application_id) VALUES(?,?,?)').run(id,sellerId,application)}
 return {id,sellerId,async call(path,data,method=data?'POST':'GET',headers={}){const r=await handleAPI(new Request(env.AUTH_ORIGIN+path,{method,headers:{Origin:env.AUTH_ORIGIN,Cookie:'__Host-malchin='+token,'Content-Type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})}),env);return {status:r.status,data:await r.json()}}};
}
const product={title:'Бодит зар',category:'cow',weightKg:250,ageMonths:36,locality:'Төв, Сум',note:'Худалдагчийн тайлбар',image:'/images/marketplace/product-beef.webp',stockUnits:2,pickup:true,delivery:true,deliveryFee:15000,status:'published',variants:[{code:'whole',price:1000001},{code:'half',price:550001}]};
const order=(id,version=1,variant='whole')=>({productId:id,variant,quantity:1,version,fulfillment:'delivery',contactName:'Хэрэглэгч',contactPhone:'99112233',address:'Улаанбаатар, байр 1'});
test('Inventory preserves cancellation headroom and stock units; completion frees headroom',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),customer=actor(db,env);try{
  const id=(await seller.call('/api/seller/listings',product)).data.listing.id;
  const saved=(await customer.call('/api/orders',order(id),'POST',{'Idempotency-Key':crypto.randomUUID()})).data.order;
  let current=(await seller.call('/api/seller/listings/'+id)).data.listing;
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,stockUnits:1000000,version:current.version},'PUT')).status,409);
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,category:'dairy',variants:[{code:'unit',price:100}],version:current.version},'PUT')).status,409);
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,stockUnits:999998,version:current.version},'PUT')).status,200);
  assert.equal((await customer.call('/api/orders/'+saved.id,{status:'cancelled',expectedStatus:'pending_confirmation'},'PATCH')).status,200);
  assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,1000000);
  current=(await seller.call('/api/seller/listings/'+id)).data.listing;
  const next=(await customer.call('/api/orders',order(id,current.version),'POST',{'Idempotency-Key':crypto.randomUUID()})).data.order;
  let expected='pending_confirmation';for(const status of ['confirmed','ready','out_for_delivery','completed']){
   assert.equal((await seller.call('/api/seller/orders/'+next.id,{status,expectedStatus:expected},'PATCH')).status,200);expected=status;
  }
  assert.equal(db.prepare('SELECT consumed FROM product_reservations WHERE id=?').get(next.reservation_id).consumed,1);
  assert.throws(()=>db.prepare('UPDATE product_reservations SET released=1 WHERE id=?').run(next.reservation_id),/reservation_terminal/);
  current=(await seller.call('/api/seller/listings/'+id)).data.listing;
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,stockUnits:1000000,version:current.version},'PUT')).status,200);
 }finally{db.close()}
});
test('Cancellation/confirmation races choose one state; failed release rolls back status and audit',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),customer=actor(db,env);try{
  const id=(await seller.call('/api/seller/listings',product)).data.listing.id;
  const saved=(await customer.call('/api/orders',order(id),'POST',{'Idempotency-Key':crypto.randomUUID()})).data.order;
  db.exec("CREATE TRIGGER fail_release BEFORE UPDATE OF released ON product_reservations BEGIN SELECT RAISE(ABORT,'test_failure'); END");
  assert.equal((await customer.call('/api/orders/'+saved.id,{status:'cancelled',expectedStatus:'pending_confirmation'},'PATCH')).status,503);
  assert.equal(db.prepare('SELECT status FROM orders WHERE id=?').get(saved.id).status,'pending_confirmation');
  assert.equal(db.prepare('SELECT count(*) n FROM audit_events').get().n,0);assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,0);
  db.exec('DROP TRIGGER fail_release');
  const results=await Promise.all([
   customer.call('/api/orders/'+saved.id,{status:'cancelled',expectedStatus:'pending_confirmation'},'PATCH'),
   seller.call('/api/seller/orders/'+saved.id,{status:'confirmed',expectedStatus:'pending_confirmation'},'PATCH')
  ]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const status=db.prepare('SELECT status FROM orders WHERE id=?').get(saved.id).status;
  assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,status==='cancelled'?2:0);
  assert.equal(db.prepare('SELECT count(*) n FROM audit_events').get().n,1);
 }finally{db.close()}
});
test('Account capabilities follow verified seller membership and immediately reflect revocation',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),customer=actor(db,env),admin=actor(db,env,{admin:true});try{
  assert.equal((await customer.call('/api/auth/me')).data.user.canSell,false);
  assert.equal((await admin.call('/api/auth/me')).data.user.canSell,false,'Admin is not automatically a seller');
  assert.equal((await seller.call('/api/auth/me')).data.user.canSell,true);
  db.prepare('UPDATE users SET email_verified=0 WHERE id=?').run(seller.id);
  assert.equal((await seller.call('/api/auth/me')).data.user.canSell,false);
  db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(seller.id);
  db.prepare('DELETE FROM seller_memberships WHERE user_id=?').run(seller.id);
  assert.equal((await seller.call('/api/auth/me')).data.user.canSell,false);
  assert.equal((await seller.call('/api/seller/listings')).status,403);
 }finally{db.close()}
});

test('Only approved sellers write owned listings; strict prices, variants and moderation',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),other=actor(db,env,{seller:true}),customer=actor(db,env),admin=actor(db,env,{admin:true});try{
  assert.equal((await customer.call('/api/seller/listings',product)).status,403);
  assert.equal((await seller.call('/api/seller/listings',{...product,variants:[{code:'whole',price:1.5}]})).status,400);
  const r=await seller.call('/api/seller/listings',product);assert.equal(r.status,201,JSON.stringify(r));const id=r.data.listing.id;assert.equal(r.data.listing.price,550001);assert.equal(r.data.listing.variants.length,2);
  assert.equal((await other.call('/api/seller/listings/'+id,{...product,version:1},'PUT')).status,403);
  assert.equal((await customer.call('/api/products/'+id)).status,200);
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,title:'Шинэ нэр',version:1},'PUT')).status,200);
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,version:1},'PUT')).status,409);
  assert.equal((await admin.call('/api/admin/listings/'+id,{moderated:true},'PATCH')).status,200);
  assert.equal((await customer.call('/api/products/'+id)).status,404);assert.deepEqual((await customer.call('/api/products/'+id+'/purchase-options')).data.options,[]);
  const current=(await seller.call('/api/seller/listings/'+id)).data.listing;
  await seller.call('/api/seller/listings/'+id,{...product,version:current.version},'PUT');assert.equal((await customer.call('/api/products/'+id)).status,404,'owner cannot bypass moderation');
 }finally{db.close()}
});
test('Orders snapshot integer prices, isolate customers/sellers and retry idempotently',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),other=actor(db,env,{seller:true}),customer=actor(db,env),stranger=actor(db,env);try{
  const id=(await seller.call('/api/seller/listings',product)).data.listing.id,key=crypto.randomUUID();
  const r=await customer.call('/api/orders',order(id),'POST',{'Idempotency-Key':key});assert.equal(r.status,201,JSON.stringify(r));const saved=r.data.order;assert.equal(saved.total,1015001);assert.equal(saved.payment_status,'unpaid');assert.equal(saved.status,'pending_confirmation');assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,0);
  const replay=await customer.call('/api/orders',order(id),'POST',{'Idempotency-Key':key});assert.equal(replay.status,200);assert.equal(replay.data.order.id,saved.id);assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n,1);
  assert.equal((await customer.call('/api/orders',{...order(id),quantity:2},'POST',{'Idempotency-Key':key})).status,409);
  assert.equal((await stranger.call('/api/orders/me')).data.orders.length,0);assert.equal((await other.call('/api/seller/orders')).data.orders.length,0);assert.equal((await seller.call('/api/seller/orders')).data.orders.length,1);
  assert.equal((await other.call('/api/seller/orders/'+saved.id,{status:'confirmed',expectedStatus:'pending_confirmation'},'PATCH')).status,403);
  assert.equal((await customer.call('/api/orders/'+saved.id,{status:'confirmed',expectedStatus:'pending_confirmation'},'PATCH')).status,403);
  assert.throws(()=>db.prepare('UPDATE orders SET total=1 WHERE id=?').run(saved.id));
  assert.equal((await seller.call('/api/seller/orders/'+saved.id,{status:'confirmed',expectedStatus:'pending_confirmation'},'PATCH')).status,200);
  assert.equal((await seller.call('/api/seller/orders/'+saved.id,{status:'completed',expectedStatus:'confirmed'},'PATCH')).status,409);
  assert.equal((await seller.call('/api/seller/orders/'+saved.id,{status:'cancelled',expectedStatus:'confirmed'},'PATCH')).status,200);
  assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,2);
  assert.equal((await seller.call('/api/seller/orders/'+saved.id,{status:'cancelled',expectedStatus:'confirmed'},'PATCH')).status,409);assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,2);
 }finally{db.close()}
});
test('Competing whole/half purchases cannot oversell; failures rollback; stale edits cannot restore sold stock',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),a=actor(db,env),b=actor(db,env);try{
  const id=(await seller.call('/api/seller/listings',product)).data.listing.id;
  const results=await Promise.all([a.call('/api/orders',order(id),'POST',{'Idempotency-Key':crypto.randomUUID()}),b.call('/api/orders',order(id,1,'half'),'POST',{'Idempotency-Key':crypto.randomUUID()})]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  assert.equal(db.prepare('SELECT count(*) AS n FROM orders').get().n,1);assert.ok(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units>=0);
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,version:1},'PUT')).status,409);
  const second=(await seller.call('/api/seller/listings',{...product,title:'Rollback'})).data.listing.id;
  db.exec("CREATE TRIGGER reject_test_order BEFORE INSERT ON orders WHEN NEW.title='Rollback' BEGIN SELECT RAISE(ABORT,'test failure'); END");
  assert.equal((await a.call('/api/orders',order(second),'POST',{'Idempotency-Key':crypto.randomUUID()})).status,503);assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(second).stock_units,2);
  assert.equal(db.prepare('SELECT count(*) AS n FROM product_reservations WHERE product_id=?').get(second).n,0);
  db.exec("DROP TRIGGER reject_test_order; CREATE TRIGGER ignore_test_order BEFORE INSERT ON orders WHEN NEW.title='Rollback' BEGIN SELECT RAISE(IGNORE); END");
  assert.equal((await a.call('/api/orders',order(second),'POST',{'Idempotency-Key':crypto.randomUUID()})).status,409);assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(second).stock_units,2,'zero-row order writes also roll back stock');
  assert.equal((await a.call('/api/orders',order(1),'POST',{'Idempotency-Key':crypto.randomUUID()})).status,409,'seed samples are never orderable');
 }finally{db.close()}
});
test('Simultaneous identical retries create one order; tampered totals and unavailable fulfillment fail',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),c=actor(db,env);try{
  const id=(await seller.call('/api/seller/listings',{...product,pickup:false})).data.listing.id,key=crypto.randomUUID();
  assert.equal((await c.call('/api/orders',{...order(id),total:1},'POST',{'Idempotency-Key':key})).status,400);
  assert.equal((await c.call('/api/orders',{...order(id),fulfillment:'pickup'},'POST',{'Idempotency-Key':key})).status,400);
  assert.equal((await c.call('/api/orders',{...order(id),quantity:0},'POST',{'Idempotency-Key':key})).status,400);
  const result=await Promise.all([c.call('/api/orders',order(id),'POST',{'Idempotency-Key':key}),c.call('/api/orders',order(id),'POST',{'Idempotency-Key':key})]);
  assert.deepEqual(result.map(r=>r.status).sort(),[200,201]);assert.equal(result[0].data.order.id,result[1].data.order.id);assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=?').get(id).stock_units,0);
  const current=(await seller.call('/api/seller/listings/'+id)).data.listing;
  assert.equal((await seller.call('/api/seller/listings/'+id,{...product,stockUnits:0,variants:[{code:'whole',price:2000000}],version:current.version},'PUT')).status,200);
  assert.equal((await c.call('/api/orders/me')).data.orders[0].total,1015001,'saved price is immutable after a listing edit');
 }finally{db.close()}
});
test('Private listing pagination is validated, complete and scoped to its seller',async()=>{
 const {db,env}=database(),seller=actor(db,env,{seller:true}),other=actor(db,env,{seller:true});try{
  for(let i=0;i<101;i++)db.prepare("INSERT INTO products(seller_id,title,price,weight,category,image,is_sample) VALUES(?, 'Paged item',1,'1kg','dairy','/images/test.webp',0)").run(seller.sellerId);
  const first=await seller.call('/api/seller/listings');assert.equal(first.data.listings.length,100);assert.equal(first.data.nextCursor,100);
  const second=await seller.call('/api/seller/listings?cursor=100');assert.equal(second.data.listings.length,1);assert.equal(second.data.nextCursor,null);
  assert.equal((await other.call('/api/seller/listings')).data.listings.length,0);
  assert.equal((await seller.call('/api/seller/listings?cursor=-1')).status,400);
  assert.equal((await seller.call('/api/seller/listings/not-a-listing',product)).status,404);
 }finally{db.close()}
});
