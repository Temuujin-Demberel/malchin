import {el} from '../../../framework/index.js';
import {field,link} from '../../../shared/ui/page.js';
import {workspaceHeading,emptyState} from '../../../shared/ui/workspace.js';
import {input,feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest,apiCollection} from '../../../shared/client/api.js';
import {money} from '../../../shared/format.js';
export const orderStatus={pending_confirmation:'Малчны баталгаажуулалт хүлээж байна',confirmed:'Баталгаажсан',ready:'Бэлэн',out_for_delivery:'Хүргэлтэд гарсан',completed:'Хүлээлгэн өгсөн',cancelled:'Цуцалсан'};
const variantName={whole:'Бүтэн',half:'Хагас',unit:'Ширхэг'};
export function checkoutPanel(host,product){
 const controller=new AbortController(),signal=controller.signal;
 const pendingKey='malchin:pending-order:'+product.id;
 const pending={get(){try{return sessionStorage.getItem(pendingKey)==='1'}catch{return false}},set(value){try{if(value)sessionStorage.setItem(pendingKey,'1');else sessionStorage.removeItem(pendingKey)}catch{/* In-memory retries still keep their idempotency key. */}}};
 async function load(){
  if(pending.get()){
   host.replaceChildren(el('div',{class:'sample-notice',role:'status'},el('p',{text:'Энэ табаас захиалгын хүсэлт илгээсэн байна. Дахин илгээхээс өмнө Миний захиалга хэсгийг шалгана уу.'}),link('Миний захиалга','/orders','btn btn-primary'),el('button',{class:'btn btn-outline',text:'Захиалгаа шалгасан. Шинэ хүсэлт эхлүүлэх',onclick:()=>{pending.set(false);load()}})));
   return;
  }
  host.replaceChildren(el('p',{role:'status',text:'Үнэ, үлдэгдэл шалгаж байна…'}));
  try{
   const {options}=await apiRequest(`/api/products/${product.id}/purchase-options`,{signal});if(signal.aborted)return;
   if(!options.length){host.replaceChildren(el('p',{class:'sample-notice',text:'Энэ зар одоогоор бодитоор захиалах боломжгүй.'}));return}
   const status=feedback(),total=el('p',{class:'price',role:'status'}),remaining=el('p');let retry;
   const p=options[0],modes=[...(p.pickupEnabled?[['pickup','Өөрөө очиж авах']]:[]),...(p.deliveryEnabled?[['delivery',`Хүргэлт (${money(p.deliveryFee)})`]]:[])];
   const form=el('form',{class:'registration-form'},el('h2',{text:'Захиалгын хүсэлт'}),field('Сонголт','variant',options.map(o=>[o.variant,`${variantName[o.variant]} · ${money(o.unitPrice)}`])),input('Тоо хэмжээ','quantity',{type:'number',min:1,max:100,value:1}),remaining,field('Хүлээн авах хэлбэр','fulfillment',modes),el('p',{text:'Очих газар / хүргэлтийн бүс: '+p.locality}),input('Хүлээн авагчийн нэр','contactName',{autocomplete:'name',minlength:2,maxlength:100}),input('Утас','contactPhone',{type:'tel',autocomplete:'tel',pattern:'[0-9]{8}',maxlength:8}),input('Хүргэлтийн хаяг','address',{required:false,minlength:5,maxlength:500,autocomplete:'street-address'}),total,el('p',{class:'sample-notice',text:'Төлбөр цахимаар авахгүй. Илгээсний дараа малчин хүсэлтийг баталгаажуулна. Жин нь тухайн зарын мэдээлэл; үнэ нь сонгосон бүтэн, хагас эсвэл нэгжийн тогтмол үнэ.'}),el('button',{type:'submit',class:'btn btn-primary',text:'Захиалгын хүсэлт илгээх'}),status);
   const update=()=>{const o=options.find(o=>o.variant===form.elements.variant.value);remaining.textContent=`Боломжтой: ${Math.floor(o.stockUnits/o.stockCost)} ${variantName[o.variant].toLowerCase()}`;const delivery=form.elements.fulfillment.value==='delivery';form.elements.address.required=delivery;form.elements.address.closest('label').hidden=!delivery;total.textContent='Нийт: '+money(o.unitPrice*Number(form.elements.quantity.value||0)+(delivery?o.deliveryFee:0))};form.addEventListener('input',update);form.addEventListener('change',update);update();
   formAction(form,status,async data=>{
    const payload={...data,productId:product.id,quantity:Number(data.quantity),version:p.version};const signature=JSON.stringify(payload);if(!retry||retry.signature!==signature)retry={signature,key:crypto.randomUUID()};
    pending.set(true);let order;
    try{({order}=await apiRequest('/api/orders',{method:'POST',data:payload,signal,headers:{'Idempotency-Key':retry.key}}));pending.set(false)}catch(error){if(error.status>=400&&error.status<500)pending.set(false);throw error}
    if(!signal.aborted)host.replaceChildren(el('div',{class:'form-success',role:'status'},el('h2',{text:'Захиалгын хүсэлт хадгалагдлаа'}),el('p',{text:orderStatus[order.status]}),el('p',{text:`${money(order.total)} · Төлөөгүй`}),link('Миний захиалга','/orders','btn btn-primary')));
   });host.replaceChildren(form,el('div',{class:'page-actions'},el('button',{class:'text-button',text:'Үнэ, үлдэгдэл шинэчлэх',onclick:load}),link('Нэвтрэх / Бүртгэл','/account','text-button')));
  }catch(error){if(!signal.aborted)host.replaceChildren(el('p',{role:'alert',text:error.message}),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:load}))}
 }load();return ()=>controller.abort();
}
export function remoteOrdersPage(target,mode='customer',{embedded=false}={}){
 const controller=new AbortController(),signal=controller.signal,host=el('section',{class:'remote-orders management-list'}),status=feedback();
 if(!embedded)target.append(workspaceHeading(mode==='seller'?'Ирсэн захиалга':'Захиалгын хяналт','Хүсэлтийг баталгаажуулж, хүлээлгэн өгөх хүртэлх төлөвийг шинэчлээрэй.'));
 target.append(host,status);const path=mode==='customer'?'/api/orders/me':`/api/${mode}/orders`;
 async function load(){host.replaceChildren(el('p',{role:'status',text:'Захиалгуудыг ачаалж байна…'}));try{const {user}=await apiRequest('/api/auth/me',{signal});if(signal.aborted)return;if(!user?.verified){host.replaceChildren(emptyState(user?'Бүртгэлээ баталгаажуулаарай':'Захиалгаа харахын тулд нэвтэрнэ үү',user?'Баталгаажуулсны дараа захиалгын хүсэлт илгээж, төлөвийг нь хянах боломжтой.':'Таны илгээсэн захиалгууд бүртгэлтэй тань холбогдон хадгалагдана.',link(user?'Баталгаажуулах':'Нэвтрэх','/account?view=login','btn btn-primary')));return}const {orders}=await apiCollection(path,'orders',{signal});if(signal.aborted)return;host.replaceChildren();if(!orders.length){host.append(emptyState(mode==='customer'?'Илгээсэн захиалга алга':'Одоогоор захиалга ирээгүй',mode==='customer'?'Бүтээгдэхүүн сонгоод захиалгын хүсэлтээ илгээгээрэй. Ноорогт хадгалсан зүйлс илгээгдэх хүртлээ энд харагдахгүй.':'Нийтэлсэн бүтээгдэхүүнд хүсэлт ирэхэд эндээс баталгаажуулж, төлөвийг шинэчилнэ.',link(mode==='customer'?'Бүтээгдэхүүн үзэх':'Миний зарууд',mode==='customer'?'/products':'/seller/listings','btn btn-primary')));return}
  host.append(el('p',{class:'workspace-note',text:'Цахим төлбөр одоогоор авахгүй. Захиалгын төлөв өөрчлөх нь төлбөр төлөгдсөнийг батлахгүй.'}));
  for(const order of orders){
   const actions=mode==='customer'?(order.status==='pending_confirmation'?['cancelled']:[]):({pending_confirmation:['confirmed','cancelled'],confirmed:['ready','cancelled'],ready:[order.fulfillment==='delivery'?'out_for_delivery':'completed','cancelled'],out_for_delivery:['completed']}[order.status]||[]);
   const row=el('article',{class:'order-card','data-order-id':order.id},el('div',{class:'order-card-header'},el('span',{class:'status-pill is-'+order.status,text:orderStatus[order.status]}),el('small',{text:'№ '+order.id})),el('div',{class:'order-card-main'},el('div',{},el('h3',{text:order.title}),el('p',{text:`${variantName[order.variant]} × ${order.quantity}`})),el('div',{class:'order-total'},el('strong',{text:money(order.total)}),el('p',{text:order.status==='cancelled'?'Цуцлагдсан хүсэлт':'Төлөөгүй'}))),el('dl',{class:'order-details'},el('div',{},el('dt',{text:order.fulfillment==='delivery'?'Хүргэлт':'Өөрөө очиж авах'}),el('dd',{text:order.fulfillment==='delivery'?`${order.delivery_address} · ${money(order.delivery_fee)}`:order.locality})),el('div',{},el('dt',{text:'Хүлээн авагч'}),el('dd',{text:order.contact_name+' · '+order.contact_phone}))));
   const actionName={confirmed:'Баталгаажуулах',ready:'Бэлэн болгох',out_for_delivery:'Хүргэлтэд гаргах',completed:'Хүлээлгэн өгсөн',cancelled:'Цуцлах'};
   row.append(el('div',{class:'page-actions'},actions.map(next=>el('button',{class:'btn '+(next==='cancelled'?'btn-outline':'btn-primary'),text:actionName[next],onclick:async()=>{row.querySelectorAll('button').forEach(button=>button.disabled=true);status.textContent='';try{await apiRequest((mode==='customer'?'/api/orders':`/api/${mode}/orders`)+'/'+order.id,{method:'PATCH',data:{status:next,expectedStatus:order.status},signal});await load()}catch(error){if(!signal.aborted){status.textContent=error.message;await load()}}}}))));host.append(row);
  }
 }catch(error){if(!signal.aborted)host.replaceChildren(el('p',{role:'status',text:error.message}),link('Миний бүртгэл','/account','btn btn-outline'),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:load}))}}
 load();return {dispose:()=>controller.abort()};
}
