import {catalogAPI} from '../src/modules/catalog/server/index.js';
import {sellersAPI} from '../src/modules/sellers/server/index.js';
import {json} from '../src/shared/server/http.js';

/** Server composition root: one Worker, module calls stay in-process. */
export async function handleAPI(request,env){
 if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405,{Allow:'GET, HEAD'});
 return await catalogAPI(request,env)??await sellersAPI(request,env)??json({error:'not_found'},404);
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api'||path.startsWith('/api/'))return handleAPI(request,env);
 return env.ASSETS.fetch(request);
}};
