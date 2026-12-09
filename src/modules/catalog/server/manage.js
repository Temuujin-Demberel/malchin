import {assertPhoto} from './photos.js';
import {json} from '../../../shared/server/http.js';
import {body,fail,string,integer,choice,pageCursor,pageResult} from '../../../shared/server/validation.js';
import {requireUser,auditStatement} from '../../auth/server/index.js';
import {sellerForUser,publicSellerReadModel} from '../../sellers/server/index.js';
const categories=['cow','sheep','goat','horse','camel','dairy'];
const images=['/images/marketplace/product-beef.webp','/images/marketplace/product-lamb.webp','/images/marketplace/product-horse.webp','/images/marketplace/product-aaruul.webp'];
export const orderableProductReadModel=`(SELECT p.id,p.seller_id AS sellerId,p.title,p.version,p.locality,p.stock_units AS stockUnits,p.pickup_enabled AS pickupEnabled,p.delivery_enabled AS deliveryEnabled,p.delivery_fee AS deliveryFee,v.code AS variant,v.price AS unitPrice,v.stock_cost AS stockCost FROM products p JOIN product_variants v ON v.product_id=p.id JOIN ${publicSellerReadModel} s ON s.id=p.seller_id WHERE p.status='published' AND p.is_sample=0 AND s.isSample=0 AND p.moderated=0)`;
export function reservationStatement(db,{id,productId,variant,quantity,version}){return db.prepare(`INSERT INTO product_reservations(id,product_id,units) SELECT ?,id,stockCost*? FROM ${orderableProductReadModel} WHERE id=? AND variant=? AND version=? AND stockUnits>=stockCost*?`).bind(id,quantity,productId,variant,version,quantity)}
export const reservationReadModel='(SELECT id,product_id AS productId,units,released FROM product_reservations)';
// Called immediately after a successful conditional order cancellation in the same batch.
export function releaseReservationStatement(db,id){return db.prepare('UPDATE product_reservations SET released=1 WHERE id=? AND released=0 AND changes()=1').bind(id)}
// Completion consumes the allocation permanently, freeing cancellation headroom.
export function consumeReservationStatement(db,id){return db.prepare('UPDATE product_reservations SET consumed=1 WHERE id=? AND consumed=0 AND released=0 AND changes()=1').bind(id)}
async function listing(db,id){const row=await db.prepare('SELECT * FROM products WHERE id=?').bind(id).first();if(row)row.variants=(await db.prepare('SELECT code,price,stock_cost AS stockCost FROM product_variants WHERE product_id=? ORDER BY code').bind(id).all()).results;return row}
function validated(data){
 const category=choice(data.category,categories),variants=data.variants;if(!Array.isArray(variants)||!variants.length||variants.length>2)fail(400,'invalid_fields');
 const seen=new Set();for(const variant of variants){if(!variant||Object.keys(variant).some(k=>!['code','price'].includes(k)))fail(400,'invalid_fields');choice(variant.code,category==='dairy'?['unit']:['whole','half']);integer(variant.price,1);if(seen.has(variant.code))fail(400,'invalid_fields');seen.add(variant.code)}
 return {title:string(data.title,2,180),category,weightKg:integer(data.weightKg,1,2000),ageMonths:integer(data.ageMonths,0,600),locality:string(data.locality,2,100),note:string(data.note??'',0,2000),image:string(data.image,1,128),stockUnits:integer(data.stockUnits,0,1000000),pickup:choice(data.pickup,[true,false]),delivery:choice(data.delivery,[true,false]),deliveryFee:integer(data.deliveryFee),status:choice(data.status,['draft','published','archived']),variants};
}
export async function marketplaceCatalogAPI(request,env){
 const path=new URL(request.url).pathname,db=env.DB;
 const quote=path.match(/^\/api\/products\/(\d+)\/purchase-options$/);
 if(quote&&request.method==='GET')return json({options:(await db.prepare(`SELECT * FROM ${orderableProductReadModel} WHERE id=? ORDER BY stockCost DESC`).bind(integer(Number(quote[1]),1,Number.MAX_SAFE_INTEGER)).all()).results});
 if(!path.startsWith('/api/seller/listings')&&!path.startsWith('/api/admin/listings'))return null;
 const admin=path.startsWith('/api/admin/'),user=await requireUser(request,env,{admin,verified:true}),seller=admin?null:await sellerForUser(db,user);if(!admin&&!seller)fail(403,'forbidden');
 const match=path.match(/^\/api\/(seller|admin)\/listings\/(\d+)$/),id=match?Number(match[2]):null;
 if(!match&&!['/api/seller/listings','/api/admin/listings'].includes(path))return json({error:'not_found'},404);
 if(match)integer(id,1,Number.MAX_SAFE_INTEGER);
 if(request.method==='GET'){
  if(id){const item=await listing(db,id);if(!item)fail(404,'not_found');if(!admin&&item.seller_id!==seller.id)fail(403,'forbidden');return json({listing:item})}
  const cursor=pageCursor(request),query=admin?db.prepare('SELECT * FROM products ORDER BY id DESC LIMIT 101 OFFSET ?').bind(cursor):db.prepare('SELECT * FROM products WHERE seller_id=? ORDER BY id DESC LIMIT 101 OFFSET ?').bind(seller.id,cursor);
  return json(pageResult('listings',(await query.all()).results,cursor));
 }
 if(admin&&id&&request.method==='PATCH'){
  const data=await body(request,['moderated']),moderated=choice(data.moderated,[true,false]);
  const result=await db.batch([db.prepare('UPDATE products SET moderated=?,version=version+1 WHERE id=? RETURNING id').bind(Number(moderated),id),auditStatement(db,user,moderated?'listing.blocked':'listing.unblocked',id)]);
  if(!result[0].results.length)fail(404,'not_found');return json({ok:true});
 }
 if(!admin&&((!id&&request.method==='POST')||(id&&request.method==='PUT'))){
  const data=await body(request,['title','category','weightKg','ageMonths','locality','note','image','stockUnits','pickup','delivery','deliveryFee','status','variants','version']),p=validated(data);if(!p.pickup&&!p.delivery)fail(400,'invalid_fields');
  if(!images.includes(p.image)&&!await assertPhoto(db,p.image,seller.id))fail(400,'invalid_photo');
  let original;if(id){original=await listing(db,id);if(!original)fail(404,'not_found');if(original.seller_id!==seller.id)fail(403,'forbidden');integer(data.version,1);if(original.version!==data.version)fail(409,'invalid_transition')}
  const price=Math.min(...p.variants.map(v=>v.price)),values=[p.title,price,p.weightKg+' кг',p.category,p.image,p.note,p.stockUnits,p.weightKg,p.ageMonths,p.locality,Number(p.pickup),Number(p.delivery),p.deliveryFee,p.status];
  if(!id){
   // One unique marker identifies this product throughout the atomic creation batch.
   const marker=crypto.randomUUID();
   const statements=[db.prepare('INSERT INTO products(title,price,weight,category,image,note,stock_units,weight_kg,age_months,locality,pickup_enabled,delivery_enabled,delivery_fee,status,seller_id,is_sample,creation_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)').bind(...values,seller.id,marker)];
   for(const v of p.variants)statements.push(db.prepare('INSERT INTO product_variants(product_id,code,price,stock_cost) SELECT id,?,?,? FROM products WHERE seller_id=? AND creation_key=?').bind(v.code,v.price,v.code==='whole'?2:1,seller.id,marker));
   statements.push(db.prepare('SELECT id FROM products WHERE seller_id=? AND creation_key=?').bind(seller.id,marker));
   const result=await db.batch(statements),newId=result.at(-1).results[0].id;
   return json({listing:await listing(db,newId)},201);
  }
  // Stock edits are deltas against the fetched value so concurrent reservations cannot be overwritten.
  const delta=p.stockUnits-original.stock_units;
  const statements=[db.prepare('UPDATE products SET title=?,price=?,weight=?,category=?,image=?,note=?,stock_units=stock_units+?,weight_kg=?,age_months=?,locality=?,pickup_enabled=?,delivery_enabled=?,delivery_fee=?,status=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND seller_id=? AND version=? RETURNING id').bind(...values.slice(0,6),delta,...values.slice(7),id,seller.id,data.version)];
  // A version guard causes the whole batch to fail on a competing edit, never deleting another edit's variants.
  const guard=crypto.randomUUID();statements.push(db.prepare('INSERT INTO product_write_guards(id,applied) VALUES(?,changes())').bind(guard),db.prepare('DELETE FROM product_variants WHERE product_id=?').bind(id));
  for(const v of p.variants)statements.push(db.prepare('INSERT INTO product_variants(product_id,code,price,stock_cost) SELECT ?,?,?,? WHERE (SELECT version FROM products WHERE id=?)=?').bind(id,v.code,v.price,v.code==='whole'?2:1,id,data.version+1));
  statements.push(db.prepare('DELETE FROM product_write_guards WHERE id=?').bind(guard));
  let result;try{result=await db.batch(statements)}catch{fail(409,'invalid_transition')}if(!result[0].results.length)fail(409,'invalid_transition');return json({listing:await listing(db,id)});
 }
 return json({error:'method_not_allowed'},405);
}
