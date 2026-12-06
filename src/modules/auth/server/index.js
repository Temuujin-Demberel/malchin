import {json} from '../../../shared/server/http.js';
import {body,fail,string,email} from '../../../shared/server/validation.js';
import {localAuth,emailAvailable,sendEmail} from '../../../shared/server/email.js';
import {randomToken,tokenHash,hashPassword,verifyPassword} from './crypto.js';
import {phoneNumber,sendChallenge,consumeChallenge} from './phone.js';
const now=()=>Math.floor(Date.now()/1000), lifetime=7*24*3600;
const publicUser=u=>({id:u.id,email:u.email,phone:u.phone,name:u.name,firstName:u.first_name,lastName:u.last_name,role:u.role,emailVerified:!!u.email_verified,phoneVerified:!!u.phone_verified,verified:u.phone?!!u.phone_verified:!!u.email_verified});
const cookieName=env=>localAuth(env)?'malchin_local':'__Host-malchin';
function cookie(env,token,age=lifetime){return `${cookieName(env)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${localAuth(env)?'':'; Secure'}`}
function requestToken(request,env){return request.headers.get('Cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName(env)+'='))?.split('=')[1]||''}
function password(value){if(typeof value!=='string'||value.length<12||value.length>128||!value.trim())fail(400,'password_length');return value}
export function checkOrigin(request,env){
 if(!env.AUTH_ORIGIN)fail(503,'auth_unconfigured');
 const url=new URL(env.AUTH_ORIGIN);
 if((url.protocol!=='https:'&&!localAuth(env))||url.origin!==env.AUTH_ORIGIN)fail(503,'auth_unconfigured');
 if(request.headers.get('Origin')!==env.AUTH_ORIGIN||request.headers.get('Sec-Fetch-Site')==='cross-site')fail(403,'invalid_origin');
}
export async function currentUser(request,env){
 const token=requestToken(request,env);if(!/^[a-f0-9]{64}$/.test(token))return null;
 const user=await env.DB.prepare('SELECT u.id,u.email,u.phone,u.name,u.first_name,u.last_name,u.role,u.email_verified,u.phone_verified FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?').bind(await tokenHash(token),now()).first();
 return user?publicUser(user):null;
}
export async function requireUser(request,env,{admin=false,verified=false}={}){
 const user=await currentUser(request,env);if(!user)fail(401,'login_required');
 if(admin&&user.role!=='admin')fail(403,'forbidden');if(verified&&!user.verified)fail(403,user.phone?'phone_verification_required':'email_verification_required');return user;
}
export function auditStatement(db,user,action,subject){return db.prepare('INSERT INTO audit_events(id,actor_id,action,subject_id) SELECT ?,?,?,? WHERE changes()>0').bind(crypto.randomUUID(),user.id,action,String(subject))}
async function limit(request,env,action,address=''){
 await env.DB.batch([env.DB.prepare('DELETE FROM auth_limits WHERE expires_at<=?').bind(now()),env.DB.prepare('DELETE FROM auth_tokens WHERE expires_at<=?').bind(now())]);
 const ip=request.headers.get('CF-Connecting-IP')||'local';
 for(const [scope,value,max] of [['ip',ip,action.startsWith('sms')?20:30],...(address?[['email',address,action==='sms-send'?5:8]]:[])]){
  const key=await tokenHash(`${scope}:${action}:${value}`),time=now();
  const row=await env.DB.prepare('INSERT INTO auth_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING count').bind(key,time+900,time,time).first();
  if(row.count>max)fail(429,'rate_limited');
 }
}
async function session(request,env,user){
 const token=randomToken(),old=requestToken(request,env);
 // A reset or privilege change may commit while scrypt is running. Never issue
 // a session based on credentials or privileges read before that change.
 const result=await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE token_hash=? OR expires_at<=?').bind(await tokenHash(old),now()),env.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) SELECT ?,id,? FROM users WHERE id=? AND password_hash=? AND email_verified=? AND phone_verified=? AND login_identifier=? AND role=? RETURNING user_id').bind(await tokenHash(token),now()+lifetime,user.id,user.password_hash,user.email_verified,user.phone_verified,user.login_identifier,user.role)]);
 if(!result[1].results.length)fail(401,'invalid_credentials');
 return cookie(env,token);
}
async function mailToken(env,user,purpose){
 const token=randomToken(),digest=await tokenHash(token);
 await env.DB.prepare('INSERT INTO auth_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)').bind(digest,user.id,purpose,now()+1800).run();
 try{return await sendEmail(env,{to:user.email,purpose,token})}catch(error){await env.DB.prepare('DELETE FROM auth_tokens WHERE token_hash=?').bind(digest).run();throw error}
}
export async function authAPI(request,env){
 const path=new URL(request.url).pathname;
 if(!path.startsWith('/api/auth/'))return null;
 if(path==='/api/auth/me'&&request.method==='GET')return json({user:await currentUser(request,env)});
 if(request.method!=='POST')return json({error:'method_not_allowed'},405);
 checkOrigin(request,env);
 if(path==='/api/auth/register'){
  const data=await body(request,['phone','password','firstName','lastName']);
  const address=phoneNumber(data.phone),firstName=string(data.firstName,1,49),lastName=string(data.lastName,1,49),name=lastName+' '+firstName,pass=password(data.password);
  await limit(request,env,'register',address);
  const encoded=await hashPassword(pass),id=crypto.randomUUID();
  const inserted=await env.DB.prepare('INSERT INTO users(id,login_identifier,name,first_name,last_name,password_hash) VALUES(?,?,?,?,?,?) ON CONFLICT(login_identifier) DO NOTHING RETURNING *').bind(id,address,name,firstName,lastName,encoded).first();
  if(!inserted)fail(409,'registration_unavailable');
  return json({user:publicUser(inserted),verificationRequired:true},201,{'Set-Cookie':await session(request,env,inserted)});
 }
 if(path==='/api/auth/login'){
  const data=await body(request,['phone','email','password']);if((data.phone===undefined)===(data.email===undefined))fail(400,'invalid_fields');
  const address=data.phone===undefined?email(data.email):phoneNumber(data.phone);string(data.password,1,128);const pass=data.password;await limit(request,env,'login',address);
  const user=await env.DB.prepare('SELECT * FROM users WHERE login_identifier=?').bind(address).first();
  if(!await verifyPassword(pass,user?.password_hash)||!user)fail(401,'invalid_credentials');
  return json({user:publicUser(user)},200,{'Set-Cookie':await session(request,env,user)});
 }
 if(path==='/api/auth/logout'){
  await body(request,[]);await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await tokenHash(requestToken(request,env))).run();
  return json({ok:true},200,{'Set-Cookie':cookie(env,'',0)});
 }
 if(path==='/api/auth/forgot-password'){
  const data=await body(request,['phone','email']);if((data.phone===undefined)===(data.email===undefined))fail(400,'invalid_fields');
  if(data.phone!==undefined){const address=phoneNumber(data.phone);await limit(request,env,'sms-send',address);const user=await env.DB.prepare('SELECT id,phone FROM users WHERE login_identifier=?').bind(address).first();return json({ok:true,...await sendChallenge(env,user,'reset')})}
  const address=email(data.email);await limit(request,env,'reset',address);
  if(!emailAvailable(env))fail(503,'email_unavailable');
  const user=await env.DB.prepare('SELECT id,email FROM users WHERE login_identifier=?').bind(address).first();
  return json({ok:true,...(user?await mailToken(env,user,'reset'):{})});
 }
 if(path==='/api/auth/send-verification'){
  await body(request,[]);const user=await requireUser(request,env);await limit(request,env,'verify',user.email);
  if(user.phone)fail(400,'phone_verification_required');if(user.emailVerified)return json({ok:true});if(!emailAvailable(env))fail(503,'email_unavailable');
  return json({ok:true,...await mailToken(env,user,'verify')});
 }
 if(path==='/api/auth/send-phone-verification'){
  await body(request,[]);const user=await requireUser(request,env);if(!user.phone)fail(400,'invalid_phone');await limit(request,env,'sms-send',user.phone);
  if(user.phoneVerified)return json({ok:true});return json({ok:true,...await sendChallenge(env,user,'verify')});
 }
 if(path==='/api/auth/verify-phone'){
  const data=await body(request,['challengeId','code']),user=await requireUser(request,env);await limit(request,env,'sms-code',user.phone||user.id);
  const verified=await consumeChallenge(env,user.id,'verify',data);return json({user:publicUser(verified)},200,{'Set-Cookie':await session(request,env,verified)});
 }
 if(path==='/api/auth/verify-email'||path==='/api/auth/reset-password'){
  const reset=path.endsWith('reset-password'),data=await body(request,reset?['token','password','phone','challengeId','code']:['token']);await limit(request,env,'token');
  if(reset&&data.phone!==undefined){
   if(data.token!==undefined)fail(400,'invalid_fields');const address=phoneNumber(data.phone);await limit(request,env,'sms-code',address);
   const user=await env.DB.prepare('SELECT id FROM users WHERE login_identifier=?').bind(address).first();if(!user)fail(400,'invalid_code');
   await consumeChallenge(env,user.id,'reset',data,await hashPassword(password(data.password)));return json({ok:true},200,{'Set-Cookie':cookie(env,'',0)});
  }
  const digest=await tokenHash(string(data.token,64,64)),purpose=reset?'reset':'verify';
  // A single conditional mutation consumes the token in the same transaction as the credential change.
  const encoded=reset?await hashPassword(password(data.password)):null,time=now();
  const update=reset?'password_hash=?,email_verified=1':'email_verified=1';
  const args=reset?[encoded,digest,purpose,time]:[digest,purpose,time];
  const results=await env.DB.batch([
   env.DB.prepare(`UPDATE users SET ${update} WHERE id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND purpose=? AND expires_at>?) RETURNING id`).bind(...args),
   env.DB.prepare('DELETE FROM sessions WHERE user_id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND purpose=? AND expires_at>?)').bind(digest,purpose,time),
   env.DB.prepare('DELETE FROM auth_tokens WHERE user_id=(SELECT user_id FROM auth_tokens WHERE token_hash=? AND purpose=? AND expires_at>?)').bind(digest,purpose,time)
  ]);
  if(!results[0].results.length)fail(400,'invalid_token');
  return json({ok:true},200,{'Set-Cookie':cookie(env,'',0)});
 }
 return json({error:'not_found'},404);
}
