/** D1 is accessed only on the server. Public endpoints deliberately support reads only. */
const PRODUCT_COLUMNS=`p.id,p.seller_id AS sellerId,p.title,p.price,p.weight,p.category,p.image,p.note,
 p.is_sample AS isSample,s.name AS seller,s.initials,s.location`;
const PRODUCT_FROM=`FROM products p JOIN sellers s ON s.id=p.seller_id
 WHERE p.status='published' AND s.is_public=1`;
const SELLER_COLUMNS='id,name,initials,location,bio,is_sample AS isSample';
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
function integer(value,min,max){if(!/^\d+$/.test(value??''))return null;const n=Number(value);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null}

export async function handleAPI(request,env){
 const url=new URL(request.url),path=url.pathname.replace(/\/$/,'');
 if(!['GET','HEAD'].includes(request.method))return json({error:'method_not_allowed'},405,{Allow:'GET, HEAD'});
 const product=path.match(/^\/api\/products\/(\d+)$/),seller=path.match(/^\/api\/sellers\/(\d+)$/);
 const collection=path==='/api/products'?'products':path==='/api/sellers'?'sellers':null;
 if(!collection&&!product&&!seller)return json({error:'not_found'},404);
 const id=product||seller?integer((product||seller)[1],1,Number.MAX_SAFE_INTEGER):null;
 if((product||seller)&&id===null)return json({error:'invalid_id'},400);
 const limit=integer(url.searchParams.get('limit')??'100',1,100),cursor=integer(url.searchParams.get('cursor')??'0',0,Number.MAX_SAFE_INTEGER);
 if(collection&&(limit===null||cursor===null))return json({error:'invalid_pagination'},400);
 if(!env.DB)return json({error:'catalog_unavailable'},503);
 try{
  let result;
  if(product){const row=await env.DB.prepare(`SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM} AND p.id=?`).bind(id).first();if(!row)return json({error:'not_found'},404);result={product:row}}
  else if(seller){const row=await env.DB.prepare(`SELECT ${SELLER_COLUMNS} FROM sellers WHERE is_public=1 AND id=?`).bind(id).first();if(!row)return json({error:'not_found'},404);result={seller:row}}
  else{
   const sql=collection==='products'?`SELECT ${PRODUCT_COLUMNS} ${PRODUCT_FROM} AND p.id>? ORDER BY p.id LIMIT ?`:`SELECT ${SELLER_COLUMNS} FROM sellers WHERE is_public=1 AND id>? ORDER BY id LIMIT ?`;
   const {results}=await env.DB.prepare(sql).bind(cursor,limit+1).all();
   const rows=results.slice(0,limit);result={[collection]:rows,nextCursor:results.length>limit?rows.at(-1).id:null};
  }
  return request.method==='HEAD'?new Response(null,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}):json(result);
 }catch(error){console.error('D1 catalog query failed',{name:error.name});return json({error:'catalog_unavailable'},503)}
}

export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api'||path.startsWith('/api/'))return handleAPI(request,env);
 return env.ASSETS.fetch(request);
}};
