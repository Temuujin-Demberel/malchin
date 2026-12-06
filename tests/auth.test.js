import test from 'node:test';
import assert from 'node:assert/strict';
import {handleAPI} from '../worker/index.js';
import {database} from './helpers/database.js';
import {sendEmail} from '../src/shared/server/email.js';
import worker from '../worker/index.js';
import {hashPassword} from '../src/modules/auth/server/crypto.js';
const password='Correct horse battery!';
function client(env){let cookie='';return {get cookie(){return cookie},async call(path,data,method=data?'POST':'GET',headers={}){const response=await handleAPI(new Request(env.AUTH_ORIGIN+path,{method,headers:{Origin:env.AUTH_ORIGIN,Cookie:cookie,'Content-Type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})}),env);if(response.headers.has('Set-Cookie'))cookie=response.headers.get('Set-Cookie').split(';')[0];return {status:response.status,headers:response.headers,data:await response.json()}}}}
const token=mail=>new URLSearchParams(new URL(mail.at(-1).text.split('\n')[0]).hash.split('?')[1]).get('token');
// Existing email accounts are migration fixtures; new registration is phone-only.
async function seedLegacyAccount(c,db,{name,email,password}){
 db.prepare('INSERT INTO users(id,login_identifier,name,password_hash) VALUES(?,?,?,?)').run(crypto.randomUUID(),email.toLowerCase(),name,await hashPassword(password));
 return c.call('/api/auth/login',{email,password});
}
test('A login that read credentials before a committed reset cannot create a session',async()=>{
 const {db,env,mail}=database(),c=client(env);try{
  await seedLegacyAccount(c,db,{name:'Race test',email:'race@example.mn',password});
  await c.call('/api/auth/forgot-password',{email:'race@example.mn'});const reset=token(mail);
  const prepare=env.DB.prepare;let interrupted=false;
  env.DB.prepare=sql=>{
   const statement=prepare(sql);
   if(sql!=='SELECT * FROM users WHERE login_identifier=?')return statement;
   return {bind(...args){const bound=statement.bind(...args);return {...bound,async first(){
    const snapshot=await bound.first();
    if(!interrupted){interrupted=true;assert.equal((await c.call('/api/auth/reset-password',{token:reset,password:'Changed password!'})).status,200)}
    return snapshot;
   }}}};
  };
  const response=await c.call('/api/auth/login',{email:'race@example.mn',password});
  assert.equal(response.status,401);assert.equal(response.headers.has('Set-Cookie'),false);
  assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,0);
 }finally{db.close()}
});
test('Email transport requires a provider receipt and bounds failures without leaking credentials',async()=>{
 const original=globalThis.fetch;const env={AUTH_ORIGIN:'https://malchin.store',RESEND_API_KEY:'test-only',MAIL_FROM:'Malchin <accounts@auth.malchin.store>'};
 try{
  for(const response of [new Response('{}',{status:200}),new Response('{}',{status:429}),new Response('invalid',{status:200})]){
   globalThis.fetch=async()=>response;await assert.rejects(sendEmail(env,{to:'recipient@example.mn',purpose:'verify',token:'test-token'}),/email_unavailable/);
  }
  globalThis.fetch=async()=>{throw new Error('provider connection failed')};await assert.rejects(sendEmail(env,{to:'recipient@example.mn',purpose:'reset',token:'test-token'}),/email_unavailable/);
  globalThis.fetch=async(url,options)=>{
   assert.equal(url,'https://api.resend.com/emails');assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);
   const message=JSON.parse(options.body);assert.match(message.text,/https:\/\/malchin.store\/#\/account\?action=verify&token=test-token/);
   return Response.json({id:'provider-receipt'});
  };
  assert.deepEqual(await sendEmail(env,{to:'recipient@example.mn',purpose:'verify',token:'test-token'}),{});
 }finally{globalThis.fetch=original}
});
test('Failed delivery deletes its token; wrong-purpose and concurrent token consumption fail closed',async()=>{
 const {db,env,mail}=database(),c=client(env);try{
  await seedLegacyAccount(c,db,{name:'Token test',email:'token@example.mn',password});
  const mailer=env.MAILER;env.MAILER={async send(){throw new Error('transport failure')}};
  assert.equal((await c.call('/api/auth/send-verification',{})).status,503);
  assert.equal(db.prepare('SELECT count(*) n FROM auth_tokens').get().n,0);
  env.MAILER=mailer;await c.call('/api/auth/send-verification',{});const verification=token(mail);
  assert.equal((await c.call('/api/auth/reset-password',{token:verification,password:'Changed password!'})).status,400);
  const result=await Promise.all([c.call('/api/auth/verify-email',{token:verification}),c.call('/api/auth/verify-email',{token:verification})]);
  assert.deepEqual(result.map(r=>r.status).sort(),[200,400]);
 }finally{db.close()}
});
test('Worker adds framing/referrer protections to assets and API without enabling CORS',async()=>{
 const {db,env}=database();env.ASSETS={fetch:async()=>new Response('<html></html>',{headers:{'Content-Type':'text/html'}})};
 try{for(const path of ['/','/api/auth/me']){
  const response=await worker.fetch(new Request(env.AUTH_ORIGIN+path),env);
  assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');assert.equal(response.headers.get('X-Frame-Options'),'DENY');
  assert.match(response.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);assert.equal(response.headers.has('Access-Control-Allow-Origin'),false);
 }}finally{db.close()}
});
test('Legacy email accounts retain salted credentials, secure login, verification and revoked logout',async()=>{
 const {db,env,mail}=database(),c=client(env);try{
  let r=await seedLegacyAccount(c,db,{name:'Өлзий',email:'User@Example.mn',password});assert.equal(r.status,200);assert.equal(r.data.user.role,'customer');assert.match(r.headers.get('Set-Cookie'),/Secure/);assert.match(r.headers.get('Set-Cookie'),/HttpOnly/);assert.match(r.headers.get('Set-Cookie'),/SameSite=Lax/);
  const stored=db.prepare('SELECT * FROM users').get();assert.equal(stored.email,'user@example.mn');assert.match(stored.password_hash,/^scrypt\$16384\$8\$5\$/);assert.ok(!stored.password_hash.includes(password));assert.equal(db.prepare('SELECT token_hash FROM sessions').get().token_hash.includes(c.cookie.split('=')[1]),false);
  assert.equal((await c.call('/api/auth/me')).data.user.id,stored.id);
  assert.equal((await c.call('/api/seller-applications/me')).status,403);
  assert.equal((await c.call('/api/auth/send-verification',{})).status,200);const verification=token(mail);
  assert.equal((await c.call('/api/auth/verify-email',{token:verification})).status,200);
  assert.equal((await c.call('/api/auth/verify-email',{token:verification})).status,400);
  assert.equal((await c.call('/api/auth/me')).data.user,null);
  assert.equal((await c.call('/api/auth/login',{email:stored.email,password})).status,200);
  const old=c.cookie;assert.equal((await c.call('/api/auth/logout',{})).status,200);
  assert.equal((await c.call('/api/auth/me',undefined,'GET',{Cookie:old})).data.user,null);
  assert.equal((await c.call('/api/seller-applications/me')).status,401);
 }finally{db.close()}
});
test('CSRF, strict JSON, duplicate phone, public admin escalation and login throttling',async()=>{
 const {db,env}=database(),c=client(env);try{
  const data={lastName:'Дорж',firstName:'Бат',phone:'99112233',password};
  assert.equal((await c.call('/api/auth/register',data,'POST',{Origin:'https://evil.test'})).status,403);
  assert.equal((await c.call('/api/auth/register',{...data,role:'admin'})).status,400);
  assert.equal((await c.call('/api/auth/register',data)).status,201);
  assert.equal((await c.call('/api/auth/register',{...data,phone:'+97699112233'})).status,409);
  assert.equal((await c.call('/api/admin/seller-applications')).status,403);
  for(let i=0;i<8;i++)assert.equal((await c.call('/api/auth/login',{phone:data.phone,password:'wrong'})).status,401);
  assert.equal((await c.call('/api/auth/login',{phone:data.phone,password})).status,429);
 }finally{db.close()}
});
test('Reset is email-bound, expiring, single use and revokes all sessions',async()=>{
 const {db,env,mail}=database(),c=client(env);try{
  await seedLegacyAccount(c,db,{name:'Бат',email:'test@example.mn',password});const old=c.cookie;
  assert.equal((await c.call('/api/auth/forgot-password',{email:'absent@example.mn'})).status,200);assert.equal(mail.length,0);
  await c.call('/api/auth/forgot-password',{email:'test@example.mn'});const expired=token(mail);db.exec('UPDATE auth_tokens SET expires_at=0');
  assert.equal((await c.call('/api/auth/reset-password',{token:expired,password:'Different password!'})).status,400);
  await c.call('/api/auth/forgot-password',{email:'test@example.mn'});const reset=token(mail);
  assert.equal((await c.call('/api/auth/reset-password',{token:reset,password:'Different password!'})).status,200);
  assert.equal((await c.call('/api/auth/me',undefined,'GET',{Cookie:old})).data.user,null);
  assert.equal((await c.call('/api/auth/reset-password',{token:reset,password})).status,400);
  assert.equal((await c.call('/api/auth/login',{email:'test@example.mn',password})).status,401);
  assert.equal((await c.call('/api/auth/login',{email:'test@example.mn',password:'Different password!'})).status,200);
 }finally{db.close()}
});
test('Seller application requires verified account and an administrator approval; samples remain unowned',async()=>{
 const {db,env}=database(),c=client(env),admin=client(env);try{
  await seedLegacyAccount(c,db,{name:'Малчин',email:'seller@example.mn',password});db.exec('UPDATE users SET email_verified=1');
  const r=await c.call('/api/seller-applications',{lastName:'Дорж',firstName:'Малчин',phone:'99112233',province:'Архангай',district:'Цэнхэр',category:'cow'});assert.equal(r.status,201);assert.equal(r.data.application.status,'pending');assert.equal(db.prepare('SELECT count(*) AS n FROM seller_memberships').get().n,0);
  const path='/api/admin/seller-applications/'+r.data.application.id;
  assert.equal((await c.call(path,{decision:'approved'},'PATCH')).status,403);
  await seedLegacyAccount(admin,db,{name:'Админ',email:'admin@example.mn',password});db.exec("UPDATE users SET role='admin',email_verified=1 WHERE email='admin@example.mn'");
  assert.equal((await admin.call('/api/auth/me')).data.user,null,'promotion revokes the previous session');
  await admin.call('/api/auth/login',{email:'admin@example.mn',password});
  assert.equal((await admin.call(path,{decision:'approved',note:'Шалгасан'},'PATCH')).status,200);
  assert.equal((await c.call('/api/seller-applications/me')).data.application.status,'approved');assert.ok(db.prepare('SELECT seller_id FROM seller_memberships').get().seller_id>4);
  assert.equal((await admin.call(path,{decision:'approved'},'PATCH')).status,409);assert.equal(db.prepare("SELECT count(*) AS n FROM audit_events WHERE action!='account.role.admin'").get().n,1);
 }finally{db.close()}
});
test('Expired sessions, missing mail configuration, oversized JSON and production test-transport isolation',async()=>{
 const {db,env}=database(),c=client(env);try{
  await seedLegacyAccount(c,db,{name:'Тест',email:'test@example.mn',password});
  delete env.MAILER;env.LOCAL_AUTH='1';env.LOCAL_EMAIL_TEST='1';
  assert.equal((await c.call('/api/auth/send-verification',{})).status,503,'test transport cannot run on HTTPS production origin');
  assert.equal((await c.call('/api/auth/forgot-password',{email:'absent@example.mn'})).status,503);
  assert.equal((await c.call('/api/auth/register',{name:'x'.repeat(17000),email:'big@example.mn',password})).status,413);
  db.exec('UPDATE sessions SET expires_at=0');assert.equal((await c.call('/api/auth/me')).data.user,null);
  assert.equal((await c.call('/api/auth/send-verification',{})).status,401);
 }finally{db.close()}
});
