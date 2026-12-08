import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {getPlatformProxy} from 'wrangler';

const root=fileURLToPath(new URL('../',import.meta.url)),configPath=path.join(root,'wrangler.jsonc');
const config=JSON.parse(fs.readFileSync(configPath,'utf8'));
assert.ok(config.r2_buckets.some(bucket=>bucket.binding==='MEDIA'));
for(const bindings of Object.values(config))if(Array.isArray(bindings))for(const binding of bindings)assert.notEqual(binding?.remote,true,'This check must only use local bindings');
const platform=await getPlatformProxy({configPath,persist:false,remoteBindings:false});
const key='local-check/'+crypto.randomUUID(),body='Malchin local R2 binding check';
try{
 const bucket=platform.env.MEDIA;
 assert.equal(await bucket.get(key),null);
 await bucket.put(key,body,{httpMetadata:{contentType:'text/plain'}});
 const stored=await bucket.get(key);assert.ok(stored);assert.equal(await stored.text(),body);
 assert.equal(stored.httpMetadata.contentType,'text/plain');
 assert.equal((await bucket.head(key)).size,Buffer.byteLength(body));
 await bucket.delete(key);assert.equal(await bucket.get(key),null);
 console.log('PASS local MEDIA binding: put, get, metadata, head, delete. No remote objects written.');
}finally{await platform.dispose()}
