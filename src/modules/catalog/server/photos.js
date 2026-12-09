import {json} from '../../../shared/server/http.js';
import {fail} from '../../../shared/server/validation.js';
import {requireUser,currentUser} from '../../auth/server/index.js';
import {sellerForUser,publicSellerReadModel} from '../../sellers/server/index.js';
import {readPhoto} from './jpeg.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const url=id=>'/images/uploads/'+id;
const now=()=>Math.floor(Date.now()/1000);
const response=row=>json({photo:{id:row.id,url:url(row.id),size:row.byte_size}},201);
export async function assertPhoto(db,image,sellerId){
 if(!image.startsWith('/images/uploads/'))return false;
 const id=image.slice(16);if(!uuid.test(id))fail(400,'invalid_photo');
 const photo=await db.prepare("SELECT id FROM listing_photos WHERE id=? AND seller_id=? AND state='ready'").bind(id,sellerId).first();if(!photo)fail(409,'photo_unavailable');return true;
}
export async function cleanupPhotos(env){
 if(!env.MEDIA)return;
 // Only expired unreferenced uploads can be claimed. Replacement triggers already
 // mark old photos for deletion. A failed R2 delete leaves its durable queue row.
 await env.DB.prepare("UPDATE listing_photos SET state='deleting' WHERE id IN (SELECT id FROM listing_photos WHERE state IN ('uploading','ready') AND created_at<? AND NOT EXISTS(SELECT 1 FROM products WHERE image='/images/uploads/'||listing_photos.id) ORDER BY created_at LIMIT 50)").bind(now()-86400).run();
 const rows=(await env.DB.prepare("SELECT id,object_key,state FROM listing_photos WHERE state='deleting' OR (state='deleted' AND deleted_at<?) ORDER BY created_at LIMIT 50").bind(now()-7*86400).all()).results;
 for(const row of rows){try{await env.MEDIA.delete(row.object_key);if(row.state==='deleted')await env.DB.prepare("DELETE FROM listing_photos WHERE id=? AND state='deleted'").bind(row.id).run();else await env.DB.prepare("UPDATE listing_photos SET state='deleted',deleted_at=? WHERE id=? AND state='deleting'").bind(now(),row.id).run()}catch{/* Retain the queue entry for the next scheduled attempt. */}}
 await env.DB.prepare('DELETE FROM photo_upload_limits WHERE expires_at<=?').bind(now()).run();
}
export async function photoAPI(request,env){
 const path=new URL(request.url).pathname,publicMatch=path.match(/^\/images\/uploads\/([^/]+)$/),privateMatch=path.match(/^\/api\/seller\/photos(?:\/([^/]+))?$/);
 if(!publicMatch&&!privateMatch)return null;
 if(publicMatch){
  if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405);
  const id=publicMatch[1];if(!uuid.test(id))fail(404,'not_found');
  const photo=await env.DB.prepare("SELECT * FROM listing_photos WHERE id=? AND state='ready'").bind(id).first();if(!photo)fail(404,'not_found');
  const published=await env.DB.prepare(`SELECT p.id FROM products p JOIN ${publicSellerReadModel} s ON s.id=p.seller_id WHERE p.image=? AND p.status='published' AND p.moderated=0 LIMIT 1`).bind(url(id)).first();
  if(!published){const user=await currentUser(request,env),seller=user?.verified?await sellerForUser(env.DB,user):null;if(!user?.verified||(user.role!=='admin'&&seller?.id!==photo.seller_id))fail(404,'not_found')}
  if(!env.MEDIA)fail(503,'media_unavailable');
  const object=await (request.method==='HEAD'?env.MEDIA.head(photo.object_key):env.MEDIA.get(photo.object_key));if(!object)fail(404,'not_found');
  return new Response(request.method==='HEAD'?null:object.body,{headers:{'Content-Type':'image/jpeg','Content-Length':String(object.size),'Content-Disposition':'inline; filename="listing-photo.jpg"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }
 const user=await requireUser(request,env,{verified:true}),seller=await sellerForUser(env.DB,user);if(!seller)fail(403,'forbidden');
 if(!env.MEDIA)fail(503,'media_unavailable');
 if(privateMatch[1]&&request.method==='DELETE'){
  const id=privateMatch[1];if(!uuid.test(id))fail(404,'not_found');
  const row=await env.DB.prepare('SELECT * FROM listing_photos WHERE id=?').bind(id).first();if(!row)return json({ok:true});if(row.seller_id!==seller.id)fail(403,'forbidden');
  const claimed=await env.DB.prepare("UPDATE listing_photos SET state='deleting' WHERE id=? AND state!='uploading' AND NOT EXISTS(SELECT 1 FROM products WHERE image=?) RETURNING id").bind(id,url(id)).first();if(!claimed)fail(409,'photo_attached');
  await cleanupPhotos(env);return json({ok:true});
 }
 if(privateMatch[1]||request.method!=='POST')return json({error:'method_not_allowed'},405);
 const id=request.headers.get('Idempotency-Key');if(!uuid.test(id||''))fail(400,'invalid_photo');
 const rate=await env.DB.prepare('INSERT INTO photo_upload_limits(seller_id,count,expires_at) VALUES(?,1,?) ON CONFLICT(seller_id) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING count').bind(seller.id,now()+900,now(),now()).first();if(rate.count>30)fail(429,'rate_limited');
 const bytes=await readPhoto(request),digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
 let row=await env.DB.prepare('SELECT * FROM listing_photos WHERE id=?').bind(id).first();
 if(row){if(row.seller_id!==seller.id||row.digest!==digest)fail(409,'idempotency_conflict');if(row.state==='ready')return response(row);fail(409,row.state==='uploading'?'photo_upload_pending':'photo_unavailable')}
 const key='listing-photos/'+seller.id+'/'+id+'.jpg';
 const inserted=await env.DB.prepare("INSERT INTO listing_photos(id,seller_id,object_key,digest,byte_size,state) SELECT ?,?,?,?,?,'uploading' WHERE (SELECT count(*) FROM listing_photos WHERE seller_id=? AND state!='deleted' AND NOT EXISTS(SELECT 1 FROM products WHERE image='/images/uploads/'||listing_photos.id))<20 ON CONFLICT(id) DO NOTHING RETURNING id").bind(id,seller.id,key,digest,bytes.length,seller.id).first();if(!inserted)fail(409,'photo_upload_pending');
 try{
  await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:'image/jpeg'}});
  row=await env.DB.prepare("UPDATE listing_photos SET state='ready' WHERE id=? AND state='uploading' RETURNING *").bind(id).first();if(!row)fail(409,'photo_unavailable');
  return response(row);
 }catch(error){
  // Do not delete a successfully committed upload if the D1 response was lost.
  const saved=await env.DB.prepare('SELECT * FROM listing_photos WHERE id=?').bind(id).first();if(saved?.state==='ready')return response(saved);
  if(saved?.state==='deleted'){try{await env.MEDIA.delete(key)}catch{await env.DB.prepare("UPDATE listing_photos SET state='deleting' WHERE id=? AND state='deleted'").bind(id).run()}throw error}
  await env.DB.prepare("UPDATE listing_photos SET state='deleting' WHERE id=? AND state='uploading'").bind(id).run();await cleanupPhotos(env);throw error;
 }
}
