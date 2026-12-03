import {json} from '../../../shared/server/http.js';
import {body,fail,string,integer,choice,pageCursor,pageResult} from '../../../shared/server/validation.js';
import {requireUser,auditStatement} from '../../auth/server/index.js';
import {sellerForUser} from '../../sellers/server/index.js';
import {orderableProductReadModel,reservationReadModel,reservationStatement,releaseReservationStatement,consumeReservationStatement} from '../../catalog/server/index.js';
const transitions={pending_confirmation:['confirmed','cancelled'],confirmed:['ready','cancelled'],ready:['out_for_delivery','completed','cancelled'],out_for_delivery:['completed'],completed:[],cancelled:[]};
export async function ordersAPI(request,env){
 const path=new URL(request.url).pathname;if(!path.startsWith('/api/orders')&&!path.startsWith('/api/seller/orders')&&!path.startsWith('/api/admin/orders'))return null;
 const admin=path.startsWith('/api/admin/'),sellerMode=path.startsWith('/api/seller/'),user=await requireUser(request,env,{admin,verified:true}),db=env.DB;
 const seller=sellerMode?await sellerForUser(db,user):null;if(sellerMode&&!seller)fail(403,'forbidden');
 if(request.method==='GET'&&['/api/orders/me','/api/seller/orders','/api/admin/orders'].includes(path)){
  const cursor=pageCursor(request),query=admin?db.prepare('SELECT * FROM orders ORDER BY created_at DESC,id DESC LIMIT 101 OFFSET ?').bind(cursor):db.prepare(`SELECT * FROM orders WHERE ${sellerMode?'seller_id':'customer_id'}=? ORDER BY created_at DESC,id DESC LIMIT 101 OFFSET ?`).bind(sellerMode?seller.id:user.id,cursor);
  return json(pageResult('orders',(await query.all()).results,cursor));
 }
 if(path==='/api/orders'&&request.method==='POST'){
  const data=await body(request,['productId','variant','quantity','version','fulfillment','contactName','contactPhone','address']);
  const productId=integer(data.productId,1,Number.MAX_SAFE_INTEGER),variant=choice(data.variant,['whole','half','unit']),quantity=integer(data.quantity,1,100),version=integer(data.version,1,Number.MAX_SAFE_INTEGER),fulfillment=choice(data.fulfillment,['pickup','delivery']);
  const name=string(data.contactName,2,100),phone=string(data.contactPhone,8,8),address=fulfillment==='delivery'?string(data.address,5,500):'';if(!/^\d{8}$/.test(phone))fail(400,'invalid_fields');
  const key=string(request.headers.get('Idempotency-Key'),16,80);if(!/^[\w-]+$/.test(key))fail(400,'invalid_fields');
  // Canonical validated request, not a client-provided price or total.
  const fingerprint=JSON.stringify([productId,variant,quantity,version,fulfillment,name,phone,address]);
  async function replay(){const existing=await db.prepare('SELECT * FROM orders WHERE customer_id=? AND idempotency_key=?').bind(user.id,key).first();if(existing&&existing.fingerprint!==fingerprint)fail(409,'idempotency_conflict');return existing}
  const prior=await replay();if(prior)return json({order:prior,replayed:true});
  const option=await db.prepare(`SELECT * FROM ${orderableProductReadModel} WHERE id=? AND variant=?`).bind(productId,variant).first();
  if(!option)fail(409,'stock_unavailable');if(option.sellerId===(await sellerForUser(db,user))?.id)fail(403,'forbidden');
  if(!(fulfillment==='pickup'?option.pickupEnabled:option.deliveryEnabled))fail(400,'invalid_fields');
  const id=crypto.randomUUID(),reservationId=crypto.randomUUID();
  const insert=db.prepare(`INSERT INTO orders(id,customer_id,seller_id,product_id,reservation_id,idempotency_key,fingerprint,title,variant,quantity,unit_price,delivery_fee,total,fulfillment,locality,contact_name,contact_phone,delivery_address)
   SELECT ?,?,p.sellerId,p.id,?,?,?,p.title,p.variant,?,p.unitPrice,CASE WHEN ?='delivery' THEN p.deliveryFee ELSE 0 END,p.unitPrice*?+CASE WHEN ?='delivery' THEN p.deliveryFee ELSE 0 END,?,p.locality,?,?,?
   FROM ${orderableProductReadModel} p JOIN ${reservationReadModel} r ON r.productId=p.id WHERE r.id=? AND p.variant=? AND (?='pickup' AND p.pickupEnabled=1 OR ?='delivery' AND p.deliveryEnabled=1) RETURNING *`).bind(id,user.id,reservationId,key,fingerprint,quantity,fulfillment,quantity,fulfillment,fulfillment,name,phone,address,reservationId,variant,fulfillment,fulfillment);
  let results;
  try{results=await db.batch([reservationStatement(db,{id:reservationId,productId,variant,quantity,version}),insert,db.prepare('INSERT INTO order_write_guards(id,applied) VALUES(?,changes())').bind(id),db.prepare('DELETE FROM order_write_guards WHERE id=?').bind(id)])}
  catch(error){const existing=await replay();if(existing)return json({order:existing,replayed:true});if(/applied=1|stock_unavailable/.test(error.message))fail(409,'stock_unavailable');throw error}
  const order=results[1].results[0];if(!order)fail(409,'stock_unavailable');return json({order},201);
 }
 const match=path.match(/^\/api\/(?:seller\/|admin\/)?orders\/([a-f0-9-]+)$/);
 if(match&&request.method==='PATCH'){
  const data=await body(request,['status','expectedStatus']),status=choice(data.status,Object.keys(transitions)),expected=choice(data.expectedStatus,Object.keys(transitions));
  const order=await db.prepare('SELECT * FROM orders WHERE id=?').bind(match[1]).first();if(!order)fail(404,'not_found');
  if(!admin&&(sellerMode?order.seller_id!==seller.id:order.customer_id!==user.id))fail(403,'forbidden');
  if(!admin&&!sellerMode&&(status!=='cancelled'||expected!=='pending_confirmation'))fail(403,'forbidden');
  if(!transitions[expected].includes(status)||order.status!==expected)fail(409,'invalid_transition');
  if(status==='out_for_delivery'&&order.fulfillment!=='delivery'||status==='completed'&&order.fulfillment==='delivery'&&expected!=='out_for_delivery')fail(409,'invalid_transition');
  const statements=[db.prepare('UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=? RETURNING *').bind(status,order.id,expected)];
  if(status==='cancelled')statements.push(releaseReservationStatement(db,order.reservation_id));
  if(status==='completed')statements.push(consumeReservationStatement(db,order.reservation_id));
  statements.push(auditStatement(db,user,'order.'+status,order.id));
  const result=await db.batch(statements);if(!result[0].results.length)fail(409,'invalid_transition');return json({order:result[0].results[0]});
 }
 return json({error:'method_not_allowed'},405);
}
