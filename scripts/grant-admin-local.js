import {execFileSync} from 'node:child_process';
import path from 'node:path';
const userId=process.argv[2],state=process.env.D1_TEST_STATE||'.wrangler/implementation-test';
if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(userId||''))throw new Error('Pass an existing verified local user UUID.');
const relative=path.relative(process.cwd(),path.resolve(state));if(relative.startsWith('..')||path.isAbsolute(relative))throw new Error('Local D1 state must remain inside this checkout.');
// Deliberately no remote mode. No email, password or token is accepted or printed.
execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','d1','execute','malchin-catalog','--local','--persist-to',state,'--command',`UPDATE users SET role='admin' WHERE id='${userId}' AND ((phone IS NOT NULL AND phone_verified=1) OR (phone IS NULL AND email_verified=1)); INSERT INTO audit_events(id,actor_id,action,subject_id) SELECT '${crypto.randomUUID()}','${userId}','admin.bootstrap.local','${userId}' WHERE changes()=1; SELECT role,email_verified FROM users WHERE id='${userId}';`],{stdio:'inherit'});
