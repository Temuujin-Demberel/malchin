import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
export function verifyBackup(filename){
 const file=path.resolve(filename),directory=path.join(root,'.wrangler','prelaunch'),relative=path.relative(directory,file);
 if(relative.startsWith('..')||path.isAbsolute(relative)||path.extname(file)!=='.sql')throw new Error('Use a .sql backup inside .wrangler/prelaunch.');
 const bytes=fs.readFileSync(file),db=new DatabaseSync(':memory:');
 try{
  // Only an in-memory database is modified. Never executes a remote command.
  db.exec(bytes.toString('utf8'));db.exec('PRAGMA foreign_keys=ON');
  const applied=db.prepare('SELECT name FROM d1_migrations ORDER BY id').all().map(r=>r.name);
  assert.deepEqual(applied,['0001_catalog.sql'],'This rehearsal targets the inspected catalog-only deployment. Reassess a newer backup before upgrading it.');
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  const before=['products','sellers'].map(table=>({table,columns:db.prepare('PRAGMA table_info('+table+')').all().map(c=>c.name),rows:db.prepare('SELECT * FROM '+table+' ORDER BY id').all()}));
  const migrations=fs.readdirSync(path.join(root,'migrations')).filter(f=>/^(000[2-9]|0010)_.*\.sql$/.test(f)).sort();assert.equal(migrations.length,9);
  for(const migration of migrations)db.exec(fs.readFileSync(path.join(root,'migrations',migration),'utf8'));
  for(const snapshot of before)assert.deepEqual(db.prepare('SELECT '+snapshot.columns.join(',')+' FROM '+snapshot.table+' ORDER BY id').all(),snapshot.rows,'Existing '+snapshot.table+' changed');
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,0);assert.equal(db.prepare('SELECT count(*) n FROM orders').get().n,0);
  const report={verifiedAt:new Date().toISOString(),backup:path.relative(root,file).replaceAll('\\','/'),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),appliedBefore:applied,rehearsedMigrations:migrations,preservedRows:Object.fromEntries(before.map(s=>[s.table,s.rows.length])),integrity:'ok',foreignKeyViolations:0,createdAccounts:0,createdOrders:0,remoteWrites:false};
  fs.writeFileSync(file+'.verification.json',JSON.stringify(report,null,2)+'\n');return report;
 }finally{db.close()}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw new Error('Usage: node scripts/verify-prelaunch-backup.js .wrangler/prelaunch/<backup>.sql');
 console.log(JSON.stringify(verifyBackup(process.argv[2]),null,2));
}
