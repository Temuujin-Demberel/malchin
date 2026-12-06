import {json} from '../../../shared/server/http.js';
import {body,fail,string,choice,pageCursor,pageResult} from '../../../shared/server/validation.js';
import {requireUser,auditStatement} from '../../auth/server/index.js';
const categories=['cow','sheep','goat','horse','camel','dairy'];
export async function sellerForUser(db,user){return db.prepare('SELECT seller_id AS id FROM seller_memberships WHERE user_id=?').bind(user.id).first()}
export async function onboardingAPI(request,env){
 const path=new URL(request.url).pathname;
 if(!path.startsWith('/api/seller-applications')&&!path.startsWith('/api/admin/seller-applications'))return null;
 const admin=path.startsWith('/api/admin/'),user=await requireUser(request,env,{admin,verified:true}),db=env.DB;
 if(path==='/api/seller-applications/me'&&request.method==='GET')return json({application:await db.prepare('SELECT * FROM seller_applications WHERE user_id=?').bind(user.id).first(),seller:await sellerForUser(db,user)});
 if(path==='/api/admin/seller-applications'&&request.method==='GET'){const cursor=pageCursor(request);return json(pageResult('applications',(await db.prepare('SELECT * FROM seller_applications ORDER BY created_at DESC,id DESC LIMIT 101 OFFSET ?').bind(cursor).all()).results,cursor))}
 if(path==='/api/seller-applications'&&request.method==='POST'){
  const data=await body(request,['firstName','lastName','phone','province','district','category']);
  const firstName=string(data.firstName,1,49),lastName=string(data.lastName,1,49);
  const values=[crypto.randomUUID(),user.id,lastName+' '+firstName,string(data.phone,8,8),string(data.province,2,100),string(data.district,2,100),choice(data.category,categories),firstName,lastName];
  if(!/^\d{8}$/.test(values[3]))fail(400,'invalid_fields');
  if(user.phone&&values[3]!==user.phone.slice(4))fail(400,'invalid_phone');
  const row=await db.prepare(`INSERT INTO seller_applications(id,user_id,name,phone,province,district,category,first_name,last_name) VALUES(?,?,?,?,?,?,?,?,?)
   ON CONFLICT(user_id) DO UPDATE SET name=excluded.name,first_name=excluded.first_name,last_name=excluded.last_name,phone=excluded.phone,province=excluded.province,district=excluded.district,category=excluded.category,status='pending',review_note='',reviewed_by=NULL WHERE seller_applications.status='rejected' RETURNING *`).bind(...values).first();
  if(!row)fail(409,'application_exists');return json({application:row},201);
 }
 const match=path.match(/^\/api\/admin\/seller-applications\/([a-f0-9-]+)$/);
 if(match&&request.method==='PATCH'){
  const data=await body(request,['decision','note']),decision=choice(data.decision,['approved','rejected']),note=string(data.note??'',0,1000),id=match[1];
  const application=await db.prepare('SELECT * FROM seller_applications WHERE id=?').bind(id).first();
  if(!application)fail(404,'not_found');if(application.status!=='pending')fail(409,'invalid_transition');
  const statements=[];
  if(decision==='approved')statements.push(
   db.prepare("INSERT INTO sellers(name,initials,location,bio,is_sample,is_public) SELECT name,substr(name,1,2),province,'',0,1 FROM seller_applications WHERE id=? AND status='pending'").bind(id),
   db.prepare("INSERT INTO seller_memberships(user_id,seller_id,application_id) SELECT user_id,last_insert_rowid(),id FROM seller_applications WHERE id=? AND status='pending' AND changes()=1").bind(id)
  );
  statements.push(db.prepare("UPDATE seller_applications SET status=?,review_note=?,reviewed_by=? WHERE id=? AND status='pending' RETURNING id").bind(decision,note,user.id,id),auditStatement(db,user,'seller_application.'+decision,id));
  const result=await db.batch(statements);if(!result.at(-2).results.length)fail(409,'invalid_transition');return json({ok:true});
 }
 return json({error:'method_not_allowed'},405);
}
