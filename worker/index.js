import {catalogAPI,marketplaceCatalogAPI} from '../src/modules/catalog/server/index.js';
import {ordersAPI} from '../src/modules/orders/server/index.js';
import {sellersAPI,onboardingAPI,sellerForUser} from '../src/modules/sellers/server/index.js';
import {authAPI,checkOrigin,currentUser} from '../src/modules/auth/server/index.js';
import {json} from '../src/shared/server/http.js';
import {HTTPError} from '../src/shared/server/validation.js';

/** Server composition root: one Worker, module calls stay in-process. */
export async function handleAPI(request,env){
 try {
  const path=new URL(request.url).pathname;
  // Compose capabilities through module contracts; browser labels never grant access.
  if(path==='/api/auth/me'&&request.method==='GET'){
   const user=await currentUser(request,env),seller=user?.verified?await sellerForUser(env.DB,user):null;
   return json({user:user?{...user,canSell:!!seller}:null});
  }
  if(path.startsWith('/api/auth/'))return await authAPI(request,env);
  if(path.startsWith('/api/seller-applications')||path.startsWith('/api/admin/')||path.startsWith('/api/seller/')||path.startsWith('/api/orders')){
   if(!['GET','HEAD'].includes(request.method))checkOrigin(request,env);
   return await onboardingAPI(request,env)??await marketplaceCatalogAPI(request,env)??await ordersAPI(request,env)??json({error:'not_found'},404);
  }
  if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405,{Allow:'GET, HEAD'});
  return await marketplaceCatalogAPI(request,env)??await catalogAPI(request,env)??await sellersAPI(request,env)??json({error:'not_found'},404);
 }catch(error){if(error instanceof HTTPError)return json({error:error.message},error.status,error.status===429?{'Retry-After':'900'}:{});return json({error:'service_unavailable'},503)}
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const response=path==='/api'||path.startsWith('/api/')?await handleAPI(request,env):await env.ASSETS.fetch(request);
 const secured=new Response(response.body,response);
 secured.headers.set('Referrer-Policy','no-referrer');
 secured.headers.set('X-Content-Type-Options','nosniff');
 secured.headers.set('X-Frame-Options','DENY');
 secured.headers.set('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
 return secured;
}};
