import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function database(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const file of fs.readdirSync(new URL('../../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync(new URL('../../migrations/'+file,import.meta.url),'utf8'));
 function statement(sql,args=[]){return {bind(...values){return statement(sql,values)},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){const result=db.prepare(sql).run(...args);return {meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}}},execute(){const stmt=db.prepare(sql);if(stmt.columns().length)return {results:stmt.all(...args)};const result=stmt.run(...args);return {results:[],meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}}}};
 }
 const DB={prepare:statement,async batch(statements){db.exec('BEGIN');try{const results=statements.map(s=>s.execute());db.exec('COMMIT');return results}catch(error){db.exec('ROLLBACK');throw error}}};
 const mail=[];return {db,mail,env:{DB,AUTH_ORIGIN:'https://malchin.test',MAILER:{async send(message){mail.push(message)}}}};
}
