import {el} from '../../../framework/index.js';
import {apiRequest} from '../../../shared/client/api.js';

async function normalizePhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size)throw new Error('JPEG, PNG эсвэл WebP зураг сонгоно уу.');
 if(file.size>15*1024*1024)throw new Error('Эх зураг 15 МБ-аас бага байх ёстой.');
 let bitmap;try{bitmap=await createImageBitmap(file)}catch{throw new Error('Зургийг нээж чадсангүй. Өөр зураг сонгоно уу.')}
 try{
  if(bitmap.width*bitmap.height>40000000)throw new Error('40 мегапикселээс бага зураг сонгоно уу.');
  const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));
  if(!blob||blob.size>5*1024*1024)throw new Error('Зургийг багасгаж чадсангүй. Өөр зураг сонгоно уу.');return blob;
 }finally{bitmap.close()}
}
export function photoEditor(select,{signal}){
 let generation=0,prepared=null,uploaded=null,objectURL=null,disposed=false;
 const preview=el('img',{src:select.value,alt:'Зарын зургийн урьдчилсан харагдац',width:240,height:180}),message=el('p',{class:'photo-message',role:'status','aria-live':'polite'}),caption=el('p',{class:'photo-caption'});
 const input=el('input',{type:'file',name:'photoFile',accept:'image/jpeg,image/png,image/webp'});
 const revoke=()=>{if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}};
 const reset=()=>{generation++;prepared=null;input.value='';input.setCustomValidity('');revoke();preview.src=select.value;caption.textContent=select.value.startsWith('/images/uploads/')?'Таны оруулсан зураг':'Төлөөлөх зураг';message.textContent='';cancel.hidden=true};
 const cancel=el('button',{type:'button',class:'btn btn-outline',text:'Сонгосон зургийг болих',hidden:true,onclick:reset});
 select.addEventListener('change',reset,{signal});
 input.addEventListener('change',async()=>{
  const file=input.files[0];if(!file){reset();return}const ticket=++generation;prepared=null;input.setCustomValidity('Зураг бэлдэж байна. Түр хүлээнэ үү.');message.textContent='Зураг бэлдэж байна…';cancel.hidden=false;
  try{const blob=await normalizePhoto(file);if(disposed||ticket!==generation)return;revoke();objectURL=URL.createObjectURL(blob);preview.src=objectURL;prepared={blob,key:crypto.randomUUID()};input.setCustomValidity('');caption.textContent='Шинэ зураг · Хадгалах үед илгээнэ';message.textContent='Зураг бэлэн. Хадгалах товчийг дарна уу.'}
  catch(error){if(disposed||ticket!==generation)return;input.setCustomValidity(error.message);message.textContent=error.message}
 },{signal});
 const element=el('div',{class:'photo-editor'},el('div',{class:'photo-preview'},preview,caption),el('div',{class:'photo-controls'},el('label',{},'Бүтээгдэхүүний бодит зураг',input),el('p',{class:'photo-help',text:'JPEG, PNG, WebP · 15 МБ хүртэл. Зургийг багасгаж, байршлын метадатаг арилгана.'}),cancel,message));reset();
 return {element,async upload(){
  if(!prepared)return select.value;
  const selected=prepared;input.disabled=true;select.disabled=true;message.textContent='Зураг хадгалж байна…';
  try{
   const send=()=>apiRequest('/api/seller/photos',{method:'POST',rawBody:selected.blob,signal,headers:{'Content-Type':'image/jpeg','Idempotency-Key':selected.key}});
   let result;try{result=await send()}catch(error){if(error.code!=='photo_unavailable')throw error;selected.key=crypto.randomUUID();result=await send()}
   uploaded=result.photo;message.textContent='Зураг хадгалагдлаа. Зарыг хадгалж байна…';return uploaded.url;
  }
  finally{input.disabled=false;select.disabled=false}
 },committed(){uploaded=null},dispose(){disposed=true;generation++;revoke();if(uploaded)apiRequest('/api/seller/photos/'+uploaded.id,{method:'DELETE'}).catch(()=>{/* Scheduled cleanup handles disconnected clients and attached photos. */})}};
}
