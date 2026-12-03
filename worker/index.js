import {catalogAPI} from '../src/modules/catalog/server/index.js';
import {sellersAPI,onboardingAPI} from '../src/modules/sellers/server/index.js';
import {authAPI,checkOrigin} from '../src/modules/auth/server/index.js';
import {json} from '../src/shared/server/http.js';
import {HTTPError} from '../src/shared/server/validation.js';

/** Server composition root: one Worker, module calls stay in-process. */
export async function handleAPI(request,env){
 try {
  const path=new URL(request.url).pathname;
  if(path.startsWith('/api/auth/'))return await authAPI(request,env);
  if(path.startsWith('/api/seller-applications')||path.startsWith('/api/admin/')){
   if(!['GET','HEAD'].includes(request.method))checkOrigin(request,env);
   return await onboardingAPI(request,env)??json({error:'not_found'},404);
  }
  if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405,{Allow:'GET, HEAD'});
  return await catalogAPI(request,env)??await sellersAPI(request,env)??json({error:'not_found'},404);
 }catch(error){if(error instanceof HTTPError)return json({error:error.message},error.status,error.status===429?{'Retry-After':'900'}:{});return json({error:'service_unavailable'},503)}
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api'||path.startsWith('/api/'))return handleAPI(request,env);
 return env.ASSETS.fetch(request);
}};
