import {fail,string} from '../../../shared/server/validation.js';
import {smsAvailable,smsSecret,sendSMS} from '../../../shared/server/sms.js';
import {randomToken} from './crypto.js';
const now=()=>Math.floor(Date.now()/1000);
export function phoneNumber(value){
 const valueString=string(value,8,20).replace(/[\s()-]/g,'');
 if(!/^(?:\+976)?[0-9]{8}$/.test(valueString))fail(400,'invalid_phone');
 return valueString.startsWith('+976')?valueString:'+976'+valueString;
}
async function codeHash(env,id,code){
 const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(smsSecret(env)),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(id+':'+code)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function newCode(){let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=4294000000);return String(n%1000000).padStart(6,'0')}
export async function sendChallenge(env,user,purpose){
 if(!smsAvailable(env))fail(503,'sms_unavailable');
 const id=randomToken(),code=newCode(),time=now();
 // Unknown reset accounts receive the same public response shape, with no SMS.
 if(!user)return {challengeId:id,expiresIn:300};
 const hash=await codeHash(env,id,code);
 const row=await env.DB.prepare(`INSERT INTO phone_challenges(id,user_id,purpose,code_hash,created_at,expires_at) VALUES(?,?,?,?,?,?)
 ON CONFLICT(user_id,purpose) DO UPDATE SET id=excluded.id,code_hash=excluded.code_hash,created_at=excluded.created_at,expires_at=excluded.expires_at,attempts=0 WHERE phone_challenges.created_at<=? RETURNING id`).bind(id,user.id,purpose,hash,time,time+300,time-60).first();
 if(!row)fail(429,'sms_cooldown');
 try{return {challengeId:id,expiresIn:300,...await sendSMS(env,{to:user.phone,code,purpose})}}
 catch(error){await env.DB.prepare('DELETE FROM phone_challenges WHERE id=?').bind(id).run();throw error}
}
export async function consumeChallenge(env,userId,purpose,data,passwordHash=null){
 const id=string(data.challengeId,64,64),code=string(data.code,6,6);if(!/^[0-9]{6}$/.test(code))fail(400,'invalid_code');
 const time=now(),hash=await codeHash(env,id,code);
 const attempt=await env.DB.prepare('UPDATE phone_challenges SET attempts=attempts+1 WHERE id=? AND user_id=? AND purpose=? AND attempts<5 AND expires_at>? RETURNING code_hash').bind(id,userId,purpose,time).first();
 if(!attempt||attempt.code_hash!==hash)fail(400,'invalid_code');
 const match='SELECT user_id FROM phone_challenges WHERE id=? AND user_id=? AND purpose=? AND code_hash=? AND expires_at>? AND attempts<=5';
 const args=[id,userId,purpose,hash,time],update=passwordHash?'password_hash=?,phone_verified=1':'phone_verified=1';
 const result=await env.DB.batch([
  env.DB.prepare(`UPDATE users SET ${update} WHERE id=(${match}) RETURNING *`).bind(...(passwordHash?[passwordHash,...args]:args)),
  env.DB.prepare(`DELETE FROM sessions WHERE user_id=(${match})`).bind(...args),
  env.DB.prepare(`DELETE FROM auth_tokens WHERE user_id=(${match})`).bind(...args),
  env.DB.prepare(`DELETE FROM phone_challenges WHERE user_id=(${match})`).bind(...args)
 ]);
 if(!result[0].results.length)fail(400,'invalid_code');return result[0].results[0];
}
