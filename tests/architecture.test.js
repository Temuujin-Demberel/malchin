import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
function walk(dir){return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(dir+'/'+entry.name):entry.name.endsWith('.js')?[dir+'/'+entry.name]:[])}
const files=[...walk('src'),...walk('worker')];
const sources=new Map(files.map(file=>[file,fs.readFileSync(path.join(root,file),'utf8')]));
const moduleOf=file=>file.match(/^src\/modules\/([^/]+)\/(client|server)\//)?.slice(1).join('/');
const server=file=>file.startsWith('worker/')||file.includes('/server/');
const lowLevel=file=>/^src\/(shared|components|framework)\//.test(file);
const dependencies=source=>[...source.matchAll(/(?:import|export)\s+(?:[^'";]*?\s+from\s*)?['"]([^'"]+)['"]/g),...source.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)].map(match=>match[1]);

function violation(from,to){
 const own=moduleOf(from),other=moduleOf(to);
 if(other&&own!==other&&!to.endsWith('/index.js'))return 'private module import';
 if(lowLevel(from)&&(/src\/(modules|app)\//.test(to)||to==='src/main.js'||to.startsWith('worker/')))return 'shared layer depends on application';
 if(own&&(to.startsWith('src/app/')||to==='src/main.js'||to.startsWith('worker/')))return 'module depends on composition root';
 if(!server(from)&&server(to))return 'server code reaches browser';
 if(server(from)&&!server(to))return 'server depends on browser code';
 return null;
}

test('module imports use public contracts and keep browser/server graphs separate',()=>{
 for(const [from,source] of sources){
  for(const dependency of dependencies(source)){
   if(!dependency.startsWith('.'))continue;
   const to=path.posix.normalize(path.posix.join(path.posix.dirname(from),dependency));
   assert.equal(violation(from,to),null,`${from} -> ${to}`);
   assert.ok(fs.existsSync(path.join(root,to)),`Missing dependency: ${from} -> ${to}`);
  }
 }
 // These fixtures ensure the guard detects the boundaries it promises to enforce.
 assert.equal(violation('src/modules/orders/client/page.js','src/modules/catalog/client/data.js'),'private module import');
 assert.equal(violation('src/components/search.js','src/modules/catalog/client/index.js'),'shared layer depends on application');
 assert.equal(violation('src/modules/catalog/client/index.js','src/modules/catalog/server/index.js'),'server code reaches browser');
});

test('module dependency graph has no cycles',()=>{
 const graph=new Map();
 for(const [from,source] of sources){
  const own=moduleOf(from)?.split('/')[0];if(!own)continue;
  if(!graph.has(own))graph.set(own,new Set());
  for(const specifier of dependencies(source)){
   const to=path.posix.normalize(path.posix.join(path.posix.dirname(from),specifier)),other=moduleOf(to)?.split('/')[0];
   if(other&&other!==own)graph.get(own).add(other);
  }
 }
 const done=new Set();
 function visit(node,stack=new Set()){
  assert.equal(stack.has(node),false,`Module cycle at ${node}`);
  if(done.has(node))return;
  for(const next of graph.get(node)||[])visit(next,new Set([...stack,node]));
  done.add(node);
 }
 for(const node of graph.keys())visit(node);
});

test('SQL stays with its owning module and the application has one deployment',()=>{
 for(const [file,source] of sources){
  const owners={listing_photos:'catalog',photo_upload_limits:'catalog',products:'catalog',product_variants:'catalog',product_reservations:'catalog',product_write_guards:'catalog',sellers:'sellers',seller_applications:'sellers',seller_memberships:'sellers',users:'auth',sessions:'auth',auth_tokens:'auth',auth_limits:'auth',phone_challenges:'auth',audit_events:'auth',orders:'orders',order_write_guards:'orders'};
  for(const [,table] of source.matchAll(/\b(?:FROM|JOIN|UPDATE|INTO)\s+(listing_photos|photo_upload_limits|products|product_variants|product_reservations|product_write_guards|sellers|seller_applications|seller_memberships|users|sessions|auth_tokens|auth_limits|phone_challenges|audit_events|order_write_guards|orders)\b/gi)){
   const owner=owners[table.toLowerCase()];
   assert.equal(moduleOf(file),owner+'/server',`${file} directly accesses ${table}`);
  }
  if(server(file)&&file.startsWith('src/modules/'))assert.doesNotMatch(source,/\bfetch\s*\(/,`Internal module calls must remain in-process: ${file}`);
 }
 const config=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8'));
 assert.equal(config.main,'worker/index.js');assert.equal(config.d1_databases.length,1);
 assert.equal(config.assets.directory,'./dist');
});
