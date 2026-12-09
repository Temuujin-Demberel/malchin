import assert from 'node:assert/strict';
import path from 'node:path';
import {getPlatformProxy} from 'wrangler';
const state=process.env.D1_TEST_STATE;
assert.match(state||'',/^\.wrangler\/implementation-test[a-z0-9-]*$/,'Use an isolated local implementation-test state directory');
const result=await fetch('http://127.0.0.1:8787/cdn-cgi/handler/scheduled');assert.equal(result.status,200,'Start the local Worker with --test-scheduled');
// Wrangler CLI adds /v3, while getPlatformProxy uses the supplied path directly.
const platform=await getPlatformProxy({configPath:'wrangler.jsonc',persist:{path:path.join(state,'v3')},remoteBindings:false});
try{
 const {results}=await platform.env.DB.prepare('SELECT state,object_key FROM listing_photos').all();assert.ok(results.length>=2,'Run photos-browser.js first');
 let deleted=0;
 for(const photo of results){const object=await platform.env.MEDIA.head(photo.object_key);if(photo.state==='ready')assert.ok(object,'Ready photo must exist');if(photo.state==='deleted'){assert.equal(object,null,'Deleted photo must be physically absent from R2');deleted++}}
 assert.ok(deleted>=2);console.log('PASS real local scheduled handler and D1/R2 consistency;',deleted,'retired objects physically removed');
}finally{await platform.dispose()}
