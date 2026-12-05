import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function bootstrapSQL(userId){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(userId||''))throw new Error('Supply the UUID of an explicitly approved, verified operator account.');
 // One conditional mutation. Migrations 0007/0008 revoke sessions/tokens/SMS and write
 // an audit event in this same transaction. Never creates users or passwords.
 return `-- Requires migrations 0007 and 0008. Verify target database and account UUID/phone separately.\nUPDATE users SET role='admin' WHERE id='${userId}' AND ((phone IS NOT NULL AND phone_verified=1) OR (phone IS NULL AND email_verified=1)) AND role='customer' AND NOT EXISTS(SELECT 1 FROM users WHERE role='admin') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='revoke_credentials_on_role_change') AND EXISTS(SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='revoke_phone_codes_on_role_change') RETURNING id,role,email_verified,phone_verified;\n`;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const sql=bootstrapSQL(process.argv[2]),directory=fileURLToPath(new URL('../.wrangler/release/',import.meta.url));
 fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(path.join(directory,'initial-admin.sql'),sql);
 console.log('Prepared .wrangler/release/initial-admin.sql for review. No database was accessed.');
}
