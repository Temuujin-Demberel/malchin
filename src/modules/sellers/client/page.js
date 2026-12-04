import {el} from '../../../framework/index.js';
import {field,link} from '../../../shared/ui/page.js';
import {input,feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest} from '../../../shared/client/api.js';
export function registrationPage(target,{categories}){
 const controller=new AbortController(),signal=controller.signal,host=el('div',{class:'auth-card'});
 target.append(el('section',{class:'auth-experience','aria-label':'Малчны бүртгэл'},host));
 const title=()=>el('h1',{class:'auth-title',text:'Малчнаар бүртгүүлэх'});
 function panel(...children){host.className='auth-card';host.replaceChildren(link('← Буцах','/account','auth-button auth-back'),title(),...children)}
 async function load(){
  panel(el('p',{role:'status',text:'Ачаалж байна…'}));
  try{
   const {user}=await apiRequest('/api/auth/me',{signal});if(signal.aborted)return;
   if(!user){host.className='auth-welcome';host.replaceChildren(el('p',{class:'auth-eyebrow',text:'МОНГОЛ НУТГИЙН ШИМ'}),title(),el('p',{class:'auth-intro',text:'Хотныхоо шимийг хэрэглэгчдэд шууд хүргээрэй. Бүртгэл үүсгэж, имэйлээ баталгаажуулаад малчны хүсэлтээ илгээнэ үү.'}),el('div',{class:'auth-welcome-actions'},el('p',{text:'Та юу хийхийг хүсэж байна вэ?'}),link('Нэвтрэх →','/account?view=login','auth-button auth-primary'),link('Малчны бүртгэл үүсгэх →','/account?view=register&type=seller','auth-button auth-secondary'),link('Хэрэглэгчээр бүртгүүлэх','/account?view=register&type=customer','auth-button auth-back')));return}
   if(!user.emailVerified){panel(el('h2',{text:'Имэйлээ баталгаажуулна уу'}),el('p',{class:'auth-description',text:'Таны хүсэлтийг бүртгэлтэй тань холбож хадгална. Эхлээд имэйлээ баталгаажуулна уу.'}),link('Миний бүртгэл','/account','auth-button auth-primary'));return}
   const {application,seller}=await apiRequest('/api/seller-applications/me',{signal});if(signal.aborted)return;panel();
   if(application){host.append(el('div',{class:'form-success',role:'status',tabindex:-1},el('h2',{text:{pending:'Хүсэлт хүлээн авлаа',approved:'Малчны эрх нээгдсэн',rejected:'Хүсэлт зөвшөөрөгдөөгүй'}[application.status]}),el('p',{text:application.status==='pending'?'Мэдээлэл серверт хадгалагдсан. Администраторын шийдвэрийг хүлээнэ үү.':application.review_note||'Хүсэлтийн төлөв шинэчлэгдсэн.'})));if(seller)host.append(link('Миний зарууд','/seller/listings','auth-button auth-primary'));if(application.status!=='rejected')return}
   const status=feedback(),form=el('form',{class:'registration-form auth-form'},el('p',{class:'auth-description',text:'Утас, байршлаа бөглөж хүсэлтээ илгээнэ үү. Администратор зөвшөөрсний дараа зар нийтлэх эрх нээгдэнэ.'}),input('Овог, нэр','name',{autocomplete:'name',minlength:2,maxlength:100,value:user.name}),input('Утасны дугаар','phone',{type:'tel',autocomplete:'tel',pattern:'[0-9]{8}',maxlength:8}),el('div',{class:'form-row'},input('Аймаг','province',{minlength:2,maxlength:100}),input('Сум','district',{minlength:2,maxlength:100})),field('Бүтээгдэхүүний төрөл','category',categories.filter(c=>c.id!=='all').map(c=>[c.id,c.title])),el('p',{class:'auth-hint',text:'Холбоо барих мэдээллийг хүсэлт шалгахад ашиглана. Нийтэд харуулахгүй.'}),el('button',{type:'submit',class:'auth-button auth-primary'},el('span',{text:'Хүсэлт илгээх'})),status);
   formAction(form,status,async data=>{await apiRequest('/api/seller-applications',{method:'POST',data,signal});if(!signal.aborted){await load();host.querySelector('[role=status]')?.focus()}});host.append(form);
  }catch(error){if(!signal.aborted)panel(el('p',{role:'alert',text:error.message}),el('button',{class:'auth-button auth-primary',text:'Дахин ачаалах',onclick:load}))}
 }load();return {dispose:()=>controller.abort()};
}
