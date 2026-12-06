import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {database} from './helpers/database.js';
import {handleAPI} from '../worker/index.js';
import {sendSMS} from '../src/shared/server/sms.js';
import {bootstrapSQL} from '../scripts/prepare-admin-bootstrap.js';
const password='Phone account password!';
function fixture(){
 const f=database(),sms=[];Object.assign(f.env,{SMS_CODE_SECRET:'test-secret-with-more-than-32-characters',SMS:{async send(message){sms.push(message);return {id:crypto.randomUUID()}}}});
 const client=()=>{let cookie='';return {async call(path,data,method=data?'POST':'GET'){
  const response=await handleAPI(new Request(f.env.AUTH_ORIGIN+path,{method,headers:{Origin:f.env.AUTH_ORIGIN,Cookie:cookie,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}),f.env);
  if(response.headers.has('Set-Cookie'))cookie=response.headers.get('Set-Cookie').split(';')[0];return {status:response.status,data:await response.json(),cookie};
 }}};
 return {...f,sms,client,code:()=>sms.at(-1).text.match(/code: ([0-9]{6})/)[1]};
}
async function register(c,phone='99112233'){const r=await c.call('/api/auth/register',{lastName:'Утасны',firstName:'бүртгэл',phone,password});assert.equal(r.status,201);return r.data.user}

test('Phone registration normalizes identifiers, persists no invented email, and enforces verification',async()=>{
 const f=fixture(),c=f.client();try{
  const user=await register(c);assert.equal(user.phone,'+97699112233');assert.equal(user.email,null);assert.equal(user.verified,false);
  assert.equal(user.lastName,'Утасны');assert.equal(user.firstName,'бүртгэл');
  for(const invalid of [{firstName:'Бат'},{lastName:'Дорж'},{lastName:' ',firstName:'Бат'},{lastName:'Дорж',firstName:'x'.repeat(50)}])assert.equal((await c.call('/api/auth/register',{...invalid,phone:'88112233',password})).status,400);
  assert.equal((await c.call('/api/auth/me')).data.user.firstName,'бүртгэл');
  const row=f.db.prepare('SELECT * FROM users WHERE id=?').get(user.id);assert.notEqual(row.password_hash,password);assert.equal(row.phone_verified,0);
  assert.equal((await c.call('/api/auth/register',{lastName:'Test',firstName:'Duplicate',phone:'+97699112233',password})).status,409);
  assert.equal((await c.call('/api/auth/register',{lastName:'Test',firstName:'Invalid',phone:'+15555555555',password})).status,400);
  assert.equal((await c.call('/api/auth/register',{lastName:'Test',firstName:'Invalid',phone:'88112233',password,role:'admin'})).status,400);
  assert.equal((await c.call('/api/auth/register',{lastName:'Test',firstName:'Invalid',phone:'88112233',email:'both@example.mn',password})).status,400);
  assert.equal((await c.call('/api/auth/register',{name:'No email signup',email:'only@example.mn',password})).status,400);
  assert.equal((await c.call('/api/seller-applications/me')).status,403);assert.equal((await c.call('/api/orders/me')).status,403);
  const sent=await c.call('/api/auth/send-phone-verification',{});assert.equal(sent.status,200);assert.equal(sent.data.testSMS,undefined);
  const challenge=f.db.prepare('SELECT * FROM phone_challenges').get();assert.notEqual(challenge.code_hash,f.code());assert.equal(challenge.code_hash.length,64);
  assert.equal((await c.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code:f.code()})).status,200);
  assert.equal((await c.call('/api/auth/me')).data.user.verified,true);assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n,1);
  const application={lastName:'Утасны',firstName:'бүртгэл',phone:'88112233',province:'Архангай',district:'Цэнхэр',category:'cow'};
  assert.equal((await c.call('/api/seller-applications',application)).status,400);
  assert.equal((await c.call('/api/seller-applications',{...application,phone:'99112233'})).status,201);
  const saved=(await c.call('/api/seller-applications/me')).data.application;assert.equal(saved.first_name,'бүртгэл');assert.equal(saved.last_name,'Утасны');
  assert.equal((await c.call('/api/seller/listings')).status,403,'Phone verification never grants seller privileges');
 }finally{f.db.close()}
});

test('SMS cooldown, replacement, five attempts, expiry and challenge ownership are enforced',async()=>{
 const f=fixture(),c=f.client(),other=f.client();try{
  await register(c);await register(other,'88112233');let sent=await c.call('/api/auth/send-phone-verification',{}),code=f.code();
  assert.equal((await c.call('/api/auth/send-phone-verification',{})).status,429);
  assert.equal((await other.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code})).status,400);
  const wrong=String((Number(code)+1)%1000000).padStart(6,'0');
  for(let i=0;i<5;i++)assert.equal((await c.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code:wrong})).status,400);
  assert.equal((await c.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code})).status,400);
  assert.equal(f.db.prepare('SELECT attempts FROM phone_challenges').get().attempts,5);
  f.db.exec('UPDATE phone_challenges SET created_at=created_at-61');const old=sent.data.challengeId;
  sent=await c.call('/api/auth/send-phone-verification',{});code=f.code();assert.equal(sent.status,200);assert.notEqual(sent.data.challengeId,old);
  assert.equal((await c.call('/api/auth/verify-phone',{challengeId:old,code})).status,400);
  f.db.exec('UPDATE phone_challenges SET expires_at=0');
  // A fresh client with the same session would still be subject to the same server limits.
  assert.equal((await c.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code})).status,400);
  assert.equal(f.db.prepare('SELECT phone_verified FROM users WHERE phone=?').get('+97699112233').phone_verified,0);
 }finally{f.db.close()}
});

test('Concurrent correct SMS verification consumes one code and failed transactions roll back',async()=>{
 const f=fixture(),c=f.client();try{
  const user=await register(c),sent=await c.call('/api/auth/send-phone-verification',{}),data={challengeId:sent.data.challengeId,code:f.code()};
  f.db.exec("CREATE TRIGGER fail_sms_session_delete BEFORE DELETE ON sessions BEGIN SELECT RAISE(ABORT,'fixture'); END");
  assert.equal((await c.call('/api/auth/verify-phone',data)).status,503);assert.equal(f.db.prepare('SELECT phone_verified FROM users').get().phone_verified,0);
  assert.equal(f.db.prepare('SELECT count(*) n FROM phone_challenges').get().n,1);f.db.exec('DROP TRIGGER fail_sms_session_delete');
  const result=await Promise.all([c.call('/api/auth/verify-phone',data),c.call('/api/auth/verify-phone',data)]);
  assert.deepEqual(result.map(r=>r.status).sort(),[200,400]);assert.equal(f.db.prepare('SELECT phone_verified FROM users WHERE id=?').get(user.id).phone_verified,1);
  assert.equal(f.db.prepare('SELECT count(*) n FROM phone_challenges').get().n,0);
 }finally{f.db.close()}
});

test('Phone reset is phone-bound, purpose-bound, single-use and revokes old sessions',async()=>{
 const f=fixture(),c=f.client(),old=f.client(),anonymous=f.client();try{
  await register(c);assert.equal((await old.call('/api/auth/login',{phone:'99112233',password})).status,200);
  const sent=await anonymous.call('/api/auth/forgot-password',{phone:'99112233'}),code=f.code();assert.equal(sent.status,200);
  const missing=await anonymous.call('/api/auth/forgot-password',{phone:'88110000'});assert.equal(missing.status,200);assert.deepEqual(Object.keys(sent.data),Object.keys(missing.data));
  assert.equal((await c.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code})).status,400);
  const data={phone:'99112233',challengeId:sent.data.challengeId,code,password:'Changed phone password!'};
  assert.equal((await anonymous.call('/api/auth/reset-password',{...data,phone:'88110000'})).status,400);
  assert.equal((await anonymous.call('/api/auth/reset-password',data)).status,200);
  assert.equal((await old.call('/api/auth/me')).data.user,null);assert.equal((await c.call('/api/auth/me')).data.user,null);
  assert.equal((await anonymous.call('/api/auth/reset-password',data)).status,400);
  assert.equal((await c.call('/api/auth/login',{phone:'99112233',password})).status,401);
  assert.equal((await c.call('/api/auth/login',{phone:'99112233',password:data.password})).status,200);assert.equal((await c.call('/api/auth/me')).data.user.phoneVerified,true);
 }finally{f.db.close()}
});

test('Reset racing a phone login cannot issue a session from stale credentials',async()=>{
 const f=fixture(),c=f.client(),reset=f.client();try{
  await register(c);const sent=await reset.call('/api/auth/forgot-password',{phone:'99112233'}),code=f.code(),prepare=f.env.DB.prepare;let interrupted=false;
  f.env.DB.prepare=sql=>{const statement=prepare(sql);if(sql!=='SELECT * FROM users WHERE login_identifier=?')return statement;
   return {bind(...args){const bound=statement.bind(...args);return {...bound,async first(){const snapshot=await bound.first();if(!interrupted){interrupted=true;assert.equal((await reset.call('/api/auth/reset-password',{phone:'99112233',challengeId:sent.data.challengeId,code,password:'Reset race password!'})).status,200)}return snapshot}}}};
  };
  assert.equal((await c.call('/api/auth/login',{phone:'99112233',password})).status,401);assert.equal(f.db.prepare('SELECT count(*) n FROM sessions').get().n,0);
 }finally{f.db.close()}
});

test('SMS delivery fails closed, deletes failed challenges and cannot expose test codes in production',async()=>{
 const f=fixture(),c=f.client();try{
  await register(c);f.env.SMS={async send(){throw new Error('private provider failure')}};
  assert.equal((await c.call('/api/auth/send-phone-verification',{})).status,503);assert.equal(f.db.prepare('SELECT count(*) n FROM phone_challenges').get().n,0);
  delete f.env.SMS;delete f.env.SMS_CODE_SECRET;Object.assign(f.env,{LOCAL_AUTH:'1',LOCAL_SMS_TEST:'1'});
  const failure=await c.call('/api/auth/send-phone-verification',{});assert.equal(failure.status,503);assert.equal(failure.data.testSMS,undefined);
  f.env.AUTH_ORIGIN='http://127.0.0.1:5173';await c.call('/api/auth/login',{phone:'99112233',password});const success=await c.call('/api/auth/send-phone-verification',{});assert.equal(success.status,200);assert.match(success.data.testSMS.code,/^[0-9]{6}$/);
 }finally{f.db.close()}
});

test('Twilio adapter checks receipts, bounds requests and does not leak provider failures',async()=>{
 const original=globalThis.fetch,env={SMS_CODE_SECRET:'test-secret-with-more-than-32-characters',TWILIO_ACCOUNT_SID:'AC'+'a'.repeat(32),TWILIO_AUTH_TOKEN:'test-only',TWILIO_MESSAGING_SERVICE_SID:'MG'+'b'.repeat(32)};
 try{
  for(const response of [Response.json({}),Response.json({sid:'SM'+'c'.repeat(32),status:'failed'}),Response.json({error:'private provider detail'},{status:429})]){
   globalThis.fetch=async()=>response;await assert.rejects(sendSMS(env,{to:'+97699112233',code:'123456',purpose:'verify'}),/sms_unavailable/);
  }
  globalThis.fetch=async(url,options)=>{assert.ok(url.endsWith('/Messages.json'));assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);assert.equal(new URLSearchParams(options.body).get('To'),'+97699112233');return Response.json({sid:'SM'+'c'.repeat(32),status:'queued',error_code:null})};
  assert.deepEqual(await sendSMS(env,{to:'+97699112233',code:'123456',purpose:'verify'}),{});
 }finally{globalThis.fetch=original}
});

test('0008 preserves existing email identities, sessions, applications, membership, audit and order data',()=>{
 const db=new DatabaseSync(':memory:'),files=fs.readdirSync(new URL('../migrations/',import.meta.url)).filter(x=>x.endsWith('.sql')).sort();
 try{
  db.exec('PRAGMA foreign_keys=ON');for(const file of files.slice(0,7))db.exec(fs.readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
  db.exec("INSERT INTO users(id,email,name,password_hash,email_verified) VALUES('legacy','Legacy@example.mn','Legacy','preserve-hash',1); INSERT INTO sessions VALUES('existing-session','legacy',9999999999); INSERT INTO auth_tokens VALUES('existing-token','legacy','reset',9999999999); INSERT INTO audit_events(id,actor_id,action,subject_id) VALUES('audit','legacy','fixture','legacy'); INSERT INTO seller_applications(id,user_id,name,phone,province,district,category,status) VALUES('application','legacy','Legacy','99112233','Province','District','cow','approved'); INSERT INTO seller_memberships VALUES('legacy',1,'application');");
  db.exec("UPDATE products SET stock_units=2 WHERE id=1; INSERT INTO product_reservations(id,product_id,units) VALUES('reservation',1,1); INSERT INTO orders(id,customer_id,seller_id,product_id,reservation_id,idempotency_key,fingerprint,title,variant,quantity,unit_price,delivery_fee,total,fulfillment,locality,contact_name,contact_phone) VALUES('order','legacy',1,1,'reservation','key','fingerprint','Title','whole',1,100,0,100,'pickup','Province','Legacy','99112233')");
  const user=db.prepare('SELECT * FROM users').get(),tables=['sessions','auth_tokens','audit_events','seller_applications','seller_memberships','orders','products','sellers','product_reservations'];
  const before=tables.map(t=>[t,db.prepare('SELECT * FROM '+t).all()]);db.exec(fs.readFileSync(new URL('../migrations/'+files[7],import.meta.url),'utf8'));
  assert.deepEqual(db.prepare('SELECT '+Object.keys(user).join(',')+' FROM users').get(),user);
  for(const [table,rows] of before)assert.deepEqual(db.prepare('SELECT * FROM '+table).all(),rows);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{db.close()}
});

test('Administrator bootstrap accepts only a verified phone and revokes sessions and SMS codes',async()=>{
 const f=fixture(),c=f.client();try{
  const user=await register(c);assert.deepEqual(f.db.prepare(bootstrapSQL(user.id)).all(),[]);
  const sent=await c.call('/api/auth/send-phone-verification',{});await c.call('/api/auth/verify-phone',{challengeId:sent.data.challengeId,code:f.code()});
  await c.call('/api/auth/forgot-password',{phone:'99112233'});assert.equal(f.db.prepare('SELECT count(*) n FROM phone_challenges').get().n,1);
  assert.equal(f.db.prepare(bootstrapSQL(user.id)).all().length,1);assert.equal(f.db.prepare('SELECT count(*) n FROM phone_challenges').get().n,0);assert.equal((await c.call('/api/auth/me')).data.user,null);
 }finally{f.db.close()}
});


test('0009 preserves existing unsplit names without guessing name components',()=>{
 const db=new DatabaseSync(':memory:');try{
  const files=fs.readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort();
  for(const file of files.slice(0,8))db.exec(fs.readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
  db.exec("INSERT INTO users(id,login_identifier,name,password_hash) VALUES('legacy','+97699112233','Existing multi part name','hash'); INSERT INTO seller_applications(id,user_id,name,phone,province,district,category) VALUES('app','legacy','Keep this display name','99112233','Province','District','cow')");
  const before=db.prepare('SELECT * FROM users').get(),app=db.prepare('SELECT * FROM seller_applications').get();
  db.exec(fs.readFileSync(new URL('../migrations/0009_separate_names.sql',import.meta.url),'utf8'));
  assert.deepEqual({...db.prepare('SELECT * FROM users').get()},{...before,first_name:null,last_name:null});
  assert.deepEqual({...db.prepare('SELECT * FROM seller_applications').get()},{...app,first_name:null,last_name:null});
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close()}
});
