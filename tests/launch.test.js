import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {database} from './helpers/database.js';
import {releaseConfig,validateRelease} from '../scripts/release-config.js';
import {bootstrapSQL} from '../scripts/prepare-admin-bootstrap.js';
import {verifyBackup} from '../scripts/verify-prelaunch-backup.js';
import {fileURLToPath} from 'node:url';
const migrations=fs.readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort().map(f=>fs.readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));

test('Backup rehearsal preserves legacy records and refuses unknown baselines or corrupt exports',()=>{
 const directory=new URL('../.wrangler/prelaunch/',import.meta.url);fs.mkdirSync(directory,{recursive:true});
 const file=fileURLToPath(new URL('fixture-'+crypto.randomUUID()+'.sql',directory));
 try{
  const sql=migrations[0]+"\nCREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT); INSERT INTO d1_migrations VALUES(1,'0001_catalog.sql'); UPDATE products SET note='Preserve this existing value',is_sample=0,price=0 WHERE id=1;";
  fs.writeFileSync(file,sql);const result=verifyBackup(file);
  assert.deepEqual(result.preservedRows,{products:4,sellers:4});assert.equal(result.createdAccounts,0);assert.equal(result.createdOrders,0);assert.equal(result.integrity,'ok');assert.equal(result.remoteWrites,false);assert.equal(fs.readFileSync(file,'utf8'),sql);
  fs.writeFileSync(file,sql+" INSERT INTO d1_migrations VALUES(2,'0002_auth.sql');");assert.throws(()=>verifyBackup(file),/Reassess a newer backup/);
  fs.writeFileSync(file,'not valid SQL');assert.throws(()=>verifyBackup(file));
  assert.throws(()=>verifyBackup(fileURLToPath(new URL('../migrations/0001_catalog.sql',import.meta.url))),/inside .wrangler/);
 }finally{for(const name of [file,file+'.verification.json'])if(fs.existsSync(name))fs.unlinkSync(name)}
});

test('Every 0001-0005 upgrade boundary preserves existing rows and legacy values',()=>{
 for(let boundary=1;boundary<=5;boundary++){
  const db=new DatabaseSync(':memory:');try{
   db.exec('PRAGMA foreign_keys=ON');for(const migration of migrations.slice(0,boundary))db.exec(migration);
   db.exec("UPDATE sellers SET is_sample=0,is_public=0,bio='Existing private seller' WHERE id=1; UPDATE products SET price=9007199254740991,weight='Existing free text',status='archived',is_sample=0,note='Existing note' WHERE id=1; INSERT INTO products(id,seller_id,title,price,weight,category,image,status,is_sample) VALUES(101,1,'Existing listing',0,'Unknown','dairy','/images/existing.webp','draft',0)");
   const snapshots=['products','sellers'].map(table=>({table,rows:db.prepare('SELECT * FROM '+table+' ORDER BY id').all()}));
   for(const migration of migrations.slice(boundary))db.exec(migration);
   for(const {table,rows} of snapshots)assert.deepEqual(db.prepare('SELECT '+Object.keys(rows[0]).join(',')+' FROM '+table+' ORDER BY id').all(),rows,'Upgrade from 000'+boundary+' changed '+table);
   assert.equal(db.prepare('SELECT count(*) n FROM product_variants').get().n,0,'Legacy data is not silently made orderable');
   assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  }finally{db.close()}
 }
});
test('0006 backfills completed allocations without changing stock or historical orders',()=>{
 const db=new DatabaseSync(':memory:');try{
  db.exec('PRAGMA foreign_keys=ON');for(const migration of migrations.slice(0,5))db.exec(migration);
  db.exec("INSERT INTO users(id,email,name,password_hash,email_verified) VALUES('test-user','fixture@example.mn','Fixture','not-a-password',1); UPDATE products SET stock_units=4 WHERE id=1; INSERT INTO product_reservations(id,product_id,units) VALUES('completed-reservation',1,2); INSERT INTO orders(id,customer_id,seller_id,product_id,reservation_id,idempotency_key,fingerprint,title,variant,quantity,unit_price,delivery_fee,total,fulfillment,locality,contact_name,contact_phone,status) VALUES('completed-order','test-user',1,1,'completed-reservation','fixture-key','fixture','Existing order','whole',1,100,0,100,'pickup','Local','Fixture','99112233','completed')");
  const before=db.prepare('SELECT * FROM orders').all(),stock=db.prepare('SELECT stock_units FROM products WHERE id=1').get().stock_units;
  for(const migration of migrations.slice(5))db.exec(migration);
  assert.deepEqual(db.prepare('SELECT * FROM orders').all(),before);assert.equal(db.prepare('SELECT stock_units FROM products WHERE id=1').get().stock_units,stock);
  assert.equal(db.prepare('SELECT consumed FROM product_reservations').get().consumed,1);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db.close()}
});
test('Initial admin SQL rejects unverified users and repeat bootstrap, revokes credentials and audits atomically',()=>{
 const {db}=database();try{
  const id=crypto.randomUUID(),other=crypto.randomUUID();
  for(const value of [id,other])db.prepare('INSERT INTO users(id,login_identifier,name,password_hash) VALUES(?,?,?,?)').run(value,value+'@example.mn','Operator','not-a-password');
  assert.deepEqual(db.prepare(bootstrapSQL(id)).all(),[]);
  db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(id);
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,9999999999)').run('fixture-session',id);
  db.prepare("INSERT INTO auth_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,'reset',9999999999)").run('fixture-reset',id);
  assert.equal(db.prepare(bootstrapSQL(id)).all().length,1);
  assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,0);assert.equal(db.prepare('SELECT count(*) n FROM auth_tokens').get().n,0);
  assert.equal(db.prepare('SELECT action FROM audit_events').get().action,'account.role.admin');
  assert.deepEqual(db.prepare(bootstrapSQL(id)).all(),[]);db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(other);
  assert.deepEqual(db.prepare(bootstrapSQL(other)).all(),[]);
  assert.throws(()=>bootstrapSQL("'; UPDATE users SET role='admin'; --"));
  db.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT,'test_failure'); END");
  assert.throws(()=>db.prepare("UPDATE users SET role='customer' WHERE id=?").run(id));
  assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'admin','Audit failure rolls back role change');
 }finally{db.close()}
});
test('Release preparation refuses missing/shared D1 and unsafe origin, test flags or routes',()=>{
 const id='11111111-1111-4111-8111-111111111111',production=releaseConfig('production'),staging=releaseConfig('staging',id);
 assert.equal(validateRelease(staging,'staging'),true);assert.equal(validateRelease(production,'production'),true);
 assert.deepEqual(production.r2_buckets,[{binding:'MEDIA',bucket_name:'malchin-media'}]);
 assert.notEqual(staging.r2_buckets[0].bucket_name,production.r2_buckets[0].bucket_name);
 for(const mutate of [c=>{delete c.r2_buckets},c=>{c.r2_buckets[0].remote=true},c=>{c.r2_buckets=production.r2_buckets}]){
  const config=structuredClone(staging);mutate(config);assert.throws(()=>validateRelease(config,'staging'));
 }
 assert.throws(()=>releaseConfig('staging'));assert.throws(()=>releaseConfig('staging',production.d1_databases[0].database_id));
 for(const mutate of [c=>{c.vars.LOCAL_AUTH='1'},c=>{c.vars.AUTH_ORIGIN='https://evil.test'},c=>{c.workers_dev=true},c=>{c.routes[0].pattern='malchin.store'},c=>{c.d1_databases[0].database_name='malchin-catalog'}]){
  const config=structuredClone(staging);mutate(config);assert.throws(()=>validateRelease(config,'staging'));
 }
});
test('Initial admin bootstrap refuses a database missing the revocation/audit trigger',()=>{
 const {db}=database();try{
  db.exec('DROP TRIGGER revoke_credentials_on_role_change');const id=crypto.randomUUID();
  db.prepare('INSERT INTO users(id,login_identifier,name,password_hash,email_verified) VALUES(?,?,?,?,1)').run(id,'operator@example.mn','Operator','not-a-password');
  assert.deepEqual(db.prepare(bootstrapSQL(id)).all(),[]);assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'customer');
 }finally{db.close()}
});
