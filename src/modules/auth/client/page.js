import {el} from '../../../framework/index.js';
import {heading,link} from '../../../shared/ui/page.js';
import {input,feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest} from '../../../shared/client/api.js';
export function accountPage(target,api,route){
 const controller=new AbortController(),signal=controller.signal;
 const host=el('section',{class:'surface-panel account-panel'});target.append(heading('Миний бүртгэл','Нэвтрэх, имэйлээ баталгаажуулах, эрхээ удирдах.'),host);
 const call=(path,options={})=>apiRequest('/api/auth/'+path,{signal,...options});
 const status=feedback();
 function deliveryStatus(result,message){
  if(result.testDelivery){const url=result.testDelivery.text.split('\n')[0];status.replaceChildren(el('span',{text:'Локал туршилт: имэйл илгээгээгүй. '}),el('a',{href:url,text:'Туршилтын холбоос нээх'}))}
  else status.textContent=message;
 }
 function emailForm(action,title,success){
  const form=el('form',{class:'registration-form'},el('h2',{text:title}));
  if(action==='register')form.append(input('Овог, нэр','name',{autocomplete:'name',minlength:2,maxlength:100}));
  form.append(input('Имэйл','email',{type:'email',autocomplete:'email',maxlength:254}));
  if(action!=='forgot-password')form.append(input('Нууц үг','password',{type:'password',autocomplete:action==='login'?'current-password':'new-password',minlength:action==='register'?12:1,maxlength:128}));
  form.append(el('button',{class:'btn btn-primary',type:'submit',text:title}),status);
  if(action!=='login')form.append(el('button',{type:'button',class:'text-button',text:'Нэвтрэх рүү буцах',onclick:render}));
  formAction(form,status,async data=>{const result=await call(action,{method:'POST',data});if(signal.aborted)return;if(success)deliveryStatus(result,success);else await render()});return form;
 }
 async function render(){
  host.replaceChildren(el('p',{role:'status',text:'Ачаалж байна…'}));
  try {
   const {user}=await call('me');if(signal.aborted)return;host.replaceChildren();
   if(user){
    host.append(el('h2',{text:user.name}),el('p',{text:user.email}),el('p',{text:user.emailVerified?'Имэйл баталгаажсан':'Имэйл баталгаажаагүй'}));
    if(!user.emailVerified)host.append(el('button',{class:'btn btn-primary',text:'Баталгаажуулах имэйл авах',onclick:async event=>{const button=event.currentTarget;button.disabled=true;try{const result=await call('send-verification',{method:'POST',data:{}});deliveryStatus(result,'Баталгаажуулах холбоос имэйлээр илгээгдлээ.')}catch(error){status.textContent=error.message}finally{button.disabled=false}}}));
    host.append(el('div',{class:'page-actions'},link('Малчны хүсэлт','/sell','btn btn-outline'),link('Миний захиалга','/orders','btn btn-outline')));
    if(user.role==='admin')host.append(link('Удирдлага','/admin','btn btn-outline'));
    host.append(el('button',{class:'text-button',text:'Гарах',onclick:async()=>{try{await call('logout',{method:'POST',data:{}});await render()}catch(error){status.textContent=error.message}}}),status);
   }else{
    host.append(emailForm('login','Нэвтрэх'),el('div',{class:'page-actions'},el('button',{class:'btn btn-outline',text:'Шинээр бүртгүүлэх',onclick:()=>host.replaceChildren(emailForm('register','Бүртгүүлэх'))}),el('button',{class:'text-button',text:'Нууц үг мартсан',onclick:()=>host.replaceChildren(emailForm('forgot-password','Сэргээх холбоос авах','Бүртгэл байгаа бол сэргээх холбоос имэйлээр илгээгдэнэ.'))})));
   }
  }catch(error){if(!signal.aborted)host.replaceChildren(el('p',{role:'alert',text:error.message}),el('button',{class:'btn btn-outline',text:'Дахин ачаалах',onclick:render}))}
 }
 const action=route.query.get('action'),token=route.query.get('token');
 if(['verify','reset'].includes(action)&&token){
  history.replaceState(null,'',location.pathname+location.search+'#/account');
  const form=el('form',{class:'registration-form'},el('h2',{text:action==='verify'?'Имэйл баталгаажуулах':'Нууц үг шинэчлэх'}));
  if(action==='reset')form.append(input('Шинэ нууц үг','password',{type:'password',autocomplete:'new-password',minlength:12,maxlength:128}));
  form.append(el('button',{type:'submit',class:'btn btn-primary',text:'Баталгаажуулах'}),status,el('button',{type:'button',class:'text-button',text:'Нэвтрэх рүү буцах',onclick:render}));host.append(form);
  formAction(form,status,async data=>{await call(action==='verify'?'verify-email':'reset-password',{method:'POST',data:{token,...data}});if(!signal.aborted){await render();status.textContent='Амжилттай. Шинээр нэвтэрнэ үү.'}});
 }else render();
 return {dispose:()=>controller.abort()};
}
