import {el} from '../../../framework/index.js';
import {breadcrumb,heading,field,link} from '../../../shared/ui/page.js';
import {input,feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest} from '../../../shared/client/api.js';
export function registrationPage(target,{categories}){
 const controller=new AbortController(),signal=controller.signal,host=el('section',{class:'surface-panel'});
 target.append(breadcrumb('Малчнаар бүртгүүлэх'),el('div',{class:'registration-layout'},el('div',{},heading('Малчнаар бүртгүүлэх','Хотныхоо шимийг хэрэглэгчдэд шууд хүргээрэй.'),el('p',{text:'Баталгаажсан имэйлтэй бүртгэлээр хүсэлт гаргана. Администратор зөвшөөрсний дараа зар нийтлэх эрх нээгдэнэ.'}),el('img',{class:'registration-art',src:'/images/hero-approved-landscape.png',alt:'Монгол нутгийн мал аж ахуй',width:760,height:448})),host));
 async function load(){
  host.replaceChildren(el('p',{role:'status',text:'Ачаалж байна…'}));
  try{
   const {user}=await apiRequest('/api/auth/me',{signal});if(signal.aborted)return;
   if(!user||!user.emailVerified){host.replaceChildren(el('h2',{text:user?'Имэйлээ баталгаажуулна уу':'Нэвтрэх эсвэл бүртгүүлэх'}),el('p',{text:'Таны хүсэлтийг бүртгэлтэй тань холбож хадгална.'}),link('Миний бүртгэл','/account','btn btn-primary'));return}
   const {application,seller}=await apiRequest('/api/seller-applications/me',{signal});if(signal.aborted)return;host.replaceChildren();
   if(application){host.append(el('div',{class:'form-success',role:'status',tabindex:-1},el('h2',{text:{pending:'Хүсэлт хүлээн авлаа',approved:'Малчны эрх нээгдсэн',rejected:'Хүсэлт зөвшөөрөгдөөгүй'}[application.status]}),el('p',{text:application.status==='pending'?'Мэдээлэл серверт хадгалагдсан. Администраторын шийдвэрийг хүлээнэ үү.':application.review_note||'Хүсэлтийн төлөв шинэчлэгдсэн.'})));if(seller)host.append(link('Миний зарууд','/seller/listings','btn btn-primary'));if(application.status!=='rejected')return}
   const status=feedback(),form=el('form',{class:'registration-form'},el('h2',{text:'Таны мэдээлэл'}),input('Овог, нэр','name',{autocomplete:'name',minlength:2,maxlength:100,value:user.name}),input('Утасны дугаар','phone',{type:'tel',autocomplete:'tel',pattern:'[0-9]{8}',maxlength:8}),el('div',{class:'form-row'},input('Аймаг','province',{minlength:2,maxlength:100}),input('Сум','district',{minlength:2,maxlength:100})),field('Бүтээгдэхүүний төрөл','category',categories.filter(c=>c.id!=='all').map(c=>[c.id,c.title])),el('p',{class:'sample-notice',text:'Холбоо барих мэдээллийг хүсэлт шалгахад ашиглана. Нийтэд харуулахгүй.'}),el('button',{type:'submit',class:'btn btn-primary',text:'Хүсэлт илгээх'}),status);
   formAction(form,status,async data=>{await apiRequest('/api/seller-applications',{method:'POST',data,signal});if(!signal.aborted){await load();host.querySelector('[role=status]')?.focus()}});host.append(form);
  }catch(error){if(!signal.aborted)host.replaceChildren(el('p',{role:'alert',text:error.message}),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:load}))}
 }load();return {dispose:()=>controller.abort()};
}
