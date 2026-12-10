import {el} from '../../../framework/index.js';
import {field,link} from '../../../shared/ui/page.js';
import {workspaceHeading,emptyState} from '../../../shared/ui/workspace.js';
import {input,feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest,apiCollection} from '../../../shared/client/api.js';
import {categories} from './data.js';
import {money} from '../../../shared/format.js';
import {photoEditor} from './photo-editor.js';
const images=[['/images/marketplace/product-beef.webp','Үхрийн мах · Төлөөлөх зураг'],['/images/marketplace/product-lamb.webp','Хонины мах · Төлөөлөх зураг'],['/images/marketplace/product-horse.webp','Адууны мах · Төлөөлөх зураг'],['/images/marketplace/product-aaruul.webp','Цагаан идээ · Төлөөлөх зураг']];
export function listingsPage(target,{refreshCatalog}={}){
 const controller=new AbortController(),signal=controller.signal,host=el('div',{class:'management-list'}),status=feedback();
 let photo;
 const create=el('button',{class:'btn btn-primary',text:'Шинэ зар',onclick:()=>edit()});
 target.append(workspaceHeading('Миний зарууд','Бүтээгдэхүүн, үнэ, үлдэгдлээ нэг дор удирдаарай.',[create]),host,status);
 const call=(path='',options={})=>apiRequest('/api/seller/listings'+path,{signal,...options});
 async function load(){
  photo?.dispose();photo=null;
  create.hidden=false;create.disabled=true;host.replaceChildren(el('p',{role:'status',text:'Заруудыг ачаалж байна…'}));
  try{
   const {listings}=await apiCollection('/api/seller/listings','listings',{signal});if(signal.aborted)return;create.disabled=false;
   const stats=[['Нийт зар',listings.length],['Нийтэлсэн',listings.filter(p=>p.status==='published'&&!p.moderated).length],['Ноорог',listings.filter(p=>p.status==='draft').length]];
   host.replaceChildren(el('div',{class:'listing-summary'},stats.map(([label,count])=>el('div',{class:'listing-stat'},el('strong',{text:count}),el('span',{text:label})))));
   if(!listings.length)host.append(emptyState('Анхны зараа нэмээрэй','Бүтээгдэхүүний үнэ, үлдэгдэл, хүлээн авах нөхцөлөө оруулаад нийтлээрэй.',el('button',{class:'btn btn-primary',text:'Анхны зар үүсгэх',onclick:()=>edit()})));
   for(const p of listings){
    const state=p.moderated?'moderated':p.status,label={draft:'Ноорог',published:'Нийтэлсэн',archived:'Архивласан',moderated:'Администратор хаасан'}[state];
    const editButton=el('button',{class:'btn btn-outline',text:'Засах',onclick:async()=>{editButton.disabled=true;try{const result=await call('/'+p.id);if(!signal.aborted)edit(result.listing)}catch(error){if(!signal.aborted)status.textContent=error.message}finally{editButton.disabled=false}}});
    host.append(el('article',{class:'listing-card'},el('img',{src:p.image,alt:'',loading:'lazy',width:112,height:112}),el('div',{},el('span',{class:'status-pill is-'+state,text:label}),el('h2',{text:p.title}),el('p',{text:(categories.find(c=>c.id===p.category)?.title||p.category)+' · '+p.locality}),el('p',{text:p.category==='dairy'?`Үлдэгдэл: ${p.stock_units} ширхэг`:`Үлдэгдэл: ${p.stock_units} хагас малын нэгж`})),el('div',{class:'listing-price'},el('strong',{text:money(p.price)}),el('small',{text:'Каталогт харагдах үнэ'}),editButton)));
   }
  }catch(error){if(!signal.aborted)host.replaceChildren(el('p',{role:'alert',text:error.message}),link('Бүртгэл ба эрх','/account?view=onboarding','btn btn-outline'),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:load}))}
 }
 function edit(p={}){
  create.hidden=true;
  const status=feedback(),variantPrice=code=>p.variants?.find(v=>v.code===code)?.price||'';
  const group=(title,...children)=>el('fieldset',{},el('legend',{text:title}),...children);
  const stockHelp=el('p',{class:'workspace-note'});
  const form=el('form',{class:'registration-form listing-editor'},
   el('h2',{text:p.id?'Зар засах':'Шинэ зар'}),
   group('Бүтээгдэхүүний мэдээлэл',
    input('Гарчиг','title',{value:p.title||'',minlength:2,maxlength:180}),
    field('Ангилал','category',categories.filter(c=>c.id!=='all').map(c=>[c.id,c.title])),
    el('div',{class:'form-row'},input('Жин (кг)','weightKg',{type:'number',min:1,max:2000,value:p.weight_kg||1}),input('Нас (сар)','ageMonths',{type:'number',min:0,max:600,value:p.age_months||0})),
    input('Тайлбар','note',{required:false,value:p.note||'',maxlength:2000}),
    field('Одоо ашиглах зураг','image',p.image?.startsWith('/images/uploads/')?[[p.image,'Миний оруулсан зураг'],...images]:images)),
   group('Үнэ ба үлдэгдэл',stockHelp,
    input('Үлдэгдэл нэгж','stockUnits',{type:'number',min:0,max:1000000,value:p.stock_units||0}),
    el('div',{class:'form-row'},input('Бүтэн үнэ (₮)','whole',{required:false,type:'number',min:1,max:1000000000,value:variantPrice('whole')}),input('Хагас үнэ (₮)','half',{required:false,type:'number',min:1,max:1000000000,value:variantPrice('half')})),
    input('Цагаан идээний нэгж үнэ (₮)','unit',{required:false,type:'number',min:1,max:1000000000,value:variantPrice('unit')})),
   group('Хүлээн авах нөхцөл',
    input('Байршил / очиж авах газар','locality',{value:p.locality||'',minlength:2,maxlength:100}),
    el('div',{class:'form-row'},field('Өөрөө очиж авах','pickup',[['yes','Боломжтой'],['no','Боломжгүй']]),field('Хүргэлт','delivery',[['no','Боломжгүй'],['yes','Боломжтой']])),
    input('Нэг захиалгын хүргэлтийн төлбөр (₮)','deliveryFee',{type:'number',min:0,max:1000000000,value:p.delivery_fee||0})),
   group('Нийтлэх төлөв',field('Төлөв','status',[['draft','Ноорог'],['published','Нийтлэх'],['archived','Архивлах']])),
   el('div',{class:'page-actions'},el('button',{class:'btn btn-primary',type:'submit',text:'Хадгалах'}),el('button',{class:'btn btn-outline',type:'button',text:'Буцах',onclick:load})),status);
  for(const [name,value] of Object.entries({category:p.category||'cow',image:p.image||images[0][0],pickup:p.pickup_enabled===0?'no':'yes',delivery:p.delivery_enabled?'yes':'no',status:p.status||'draft'}))form.elements[name].value=value;
  photo?.dispose();photo=photoEditor(form.elements.image,{signal});form.elements.image.closest('label').after(photo.element);const currentPhoto=photo;
  function type(){const dairy=form.elements.category.value==='dairy';for(const code of ['whole','half','unit']){form.elements[code].disabled=dairy?code!=='unit':code==='unit';form.elements[code].closest('label').hidden=form.elements[code].disabled}form.elements.ageMonths.disabled=dairy;form.elements.ageMonths.closest('label').hidden=dairy;stockHelp.textContent=dairy?'Үлдэгдлийг худалдах ширхэгээр оруулна. Нэгжийн үнэ нь нэг ширхэгийн үнэ.':'1 бүтэн мал = 2 хагас малын нэгж. Бүтэн, хагас үнийг тус тус оруулна. Хоосон үнийн сонголтыг борлуулахгүй.'}
  const deliveryMode=()=>{const enabled=form.elements.delivery.value==='yes';form.elements.deliveryFee.disabled=!enabled;form.elements.deliveryFee.closest('label').hidden=!enabled};
  form.elements.category.addEventListener('change',type);form.elements.delivery.addEventListener('change',deliveryMode);type();deliveryMode();
  formAction(form,status,async data=>{const image=await currentPhoto.upload();const variants=['whole','half','unit'].filter(code=>data[code]).map(code=>({code,price:Number(data[code])}));const payload={title:data.title,category:data.category,weightKg:Number(data.weightKg),ageMonths:data.category==='dairy'?0:Number(data.ageMonths),locality:data.locality,note:data.note,image,stockUnits:Number(data.stockUnits),pickup:data.pickup==='yes',delivery:data.delivery==='yes',deliveryFee:data.delivery==='yes'?Number(data.deliveryFee):0,status:data.status,variants,...(p.id?{version:p.version}:{})};await call(p.id?'/'+p.id:'',{method:p.id?'PUT':'POST',data:payload});currentPhoto.committed();await refreshCatalog?.();await load()});host.replaceChildren(form);
 }load();return {dispose:()=>{controller.abort();photo?.dispose()}};
}
