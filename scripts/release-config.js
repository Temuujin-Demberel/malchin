import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const production=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8'));
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function releaseConfig(environment,databaseId){
 if(!['staging','production'].includes(environment))throw new Error('Choose staging or production.');
 const staging=environment==='staging',id=staging?databaseId:production.d1_databases[0].database_id;
 if(!uuid.test(id||'')||/^0+-0+-0+-0+-0+$/.test(id))throw new Error('Supply the actual separate staging D1 UUID.');
 if(staging&&id===production.d1_databases[0].database_id)throw new Error('Staging must never bind the production database.');
 const hostname=staging?'staging.malchin.store':'malchin.store';
 return {
  name:staging?'malchin-website-staging':production.name,
  main:path.join(root,production.main),compatibility_date:production.compatibility_date,
  workers_dev:false,preview_urls:false,
  routes:[{pattern:hostname,custom_domain:true}],
  assets:{...production.assets,directory:path.join(root,'dist')},
  triggers:production.triggers,
  r2_buckets:production.r2_buckets.map(bucket=>({...bucket,bucket_name:staging?bucket.bucket_name+'-staging':bucket.bucket_name})),
  d1_databases:[{binding:'DB',database_name:staging?'malchin-catalog-staging':'malchin-catalog',database_id:id,migrations_dir:path.join(root,'migrations')}],
  vars:{AUTH_ORIGIN:'https://'+hostname,MAIL_FROM:`Malchin <accounts@${staging?'staging-auth':'auth'}.malchin.store>`}
 };
}
export function validateRelease(config,environment){
 const expected=releaseConfig(environment,config.d1_databases?.[0]?.database_id);
 for(const key of ['name','main','compatibility_date','workers_dev','preview_urls','routes','assets','d1_databases','r2_buckets','triggers','vars']){
  if(JSON.stringify(config[key])!==JSON.stringify(expected[key]))throw new Error('Unexpected release configuration: '+key);
 }
 if(Object.keys(config).some(key=>!Object.hasOwn(expected,key)))throw new Error('Unexpected release configuration key.');
 return true;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [action,environment,value]=process.argv.slice(2);
 if(action==='prepare'){
  const config=releaseConfig(environment,value),directory=path.join(root,'.wrangler','release');
  fs.mkdirSync(directory,{recursive:true});const output=path.join(directory,environment+'.json');
  fs.writeFileSync(output,JSON.stringify(config,null,2)+'\n');
  console.log('Prepared local configuration: '+output+'\nNo remote action performed. Sender, DNS, secrets and database ownership still require verification.');
 }else if(action==='check'){
  const file=value||path.join(root,'.wrangler','release',environment+'.json');
  validateRelease(JSON.parse(fs.readFileSync(file,'utf8')),environment);
  console.log('Local configuration guard passed. Remote resources, mail delivery and secrets are NOT verified.');
 }else throw new Error('Usage: node scripts/release-config.js prepare|check staging|production [staging-uuid|config-file]');
}
