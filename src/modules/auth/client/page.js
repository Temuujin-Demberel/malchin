import {el} from '../../../framework/index.js';
import {link} from '../../../shared/ui/page.js';
import {feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest} from '../../../shared/client/api.js';
import {accountDashboard} from './dashboard.js';
import {workspaceHeading} from '../../../shared/ui/workspace.js';

// Decorative line icons follow the shared header's stroke vocabulary.
function icon(name){
 const paths={arrow:'M5 12h14m-6-6 6 6-6 6',back:'M19 12H5m6-6-6 6 6 6',mail:'M3 5h18v14H3z M3 6l9 7 9-7',lock:'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2',seller:'M3 8h18 M6 8l2-5h8l2 5 M7 8v3a5 5 0 0 0 10 0V8 M3 22v-2a9 6 0 0 1 18 0v2 M9 17l3 4 3-4',login:'M14 3h6v18h-6 M3 12h12m-5-5 5 5-5 5'};
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[name]);svg.append(path);return svg;
}

export function accountPage(target,api,route){
 const controller=new AbortController(),signal=controller.signal;
 const host=el('section',{class:'auth-experience','aria-label':'Миний бүртгэл'});target.append(host);
 const status=feedback(),call=(path,options={})=>apiRequest('/api/auth/'+path,{signal,...options});
 const seller=route.query.get('type')==='seller';
 let childView;
 // A non-secret, user-scoped UI preference resumes the chosen flow after verification.
 // It never grants seller access; the server checks verification and approval.
 const intentKey=id=>'malchin:onboarding:'+id;
 function sellerIntent(id){try{return localStorage.getItem(intentKey(id))==='seller'}catch{return false}}
 function setSellerIntent(id,enabled){try{if(enabled)localStorage.setItem(intentKey(id),'seller');else localStorage.removeItem(intentKey(id))}catch{/* Storage is optional; the account step remains directly accessible. */}}
 const navigate=(view,type)=>api.navigate('/account'+(view?'?view='+view+(type?'&type='+type:''):''));
 const button=(text,action,style='auth-primary',symbol='arrow')=>el('button',{type:'button',class:'auth-button '+style,onclick:action},el('span',{text}),icon(symbol));
 const back=(action=()=>navigate())=>button('Буцах',action,'auth-back','back');
 const title=text=>el('h1',{class:'auth-title',text,tabindex:-1});
 function show(...children){childView?.dispose();childView=null;status.replaceChildren();host.replaceChildren(...children)}
 function scene(enabled){host.className=enabled?'auth-experience':'account-overview';api.setAccountScene?.(enabled)}
 function card(...children){return el('div',{class:'auth-card'},...children)}
 function deliveryStatus(result,message){
  if(result.testSMS){status.replaceChildren(el('span',{text:'Локал туршилт — SMS илгээгээгүй. Код: '}),el('strong',{'data-testid':'local-sms-code',text:result.testSMS.code}));return}
  if(result.testDelivery){const url=result.testDelivery.text.split('\n')[0];status.replaceChildren(el('span',{text:'Локал туршилт: имэйл илгээгээгүй. '}),el('a',{href:url,text:'Туршилтын холбоос нээх'}))}
  else status.textContent=message;
 }
 function field(label,name,{symbol='user',...props}={}){
  const control=el('input',{id:'account-'+name,name,required:true,...props});
  const wrap=el('div',{class:'auth-input'},icon(symbol),control);
  if(props.type==='password'){
   const toggle=el('button',{type:'button',class:'auth-password-toggle','aria-label':label+' харуулах','aria-pressed':'false','aria-controls':control.id,onclick:()=>{
    const visible=control.type==='password';control.type=visible?'text':'password';toggle.setAttribute('aria-pressed',String(visible));toggle.setAttribute('aria-label',label+(visible?' нуух':' харуулах'));
   }},icon('eye'));wrap.append(toggle);
  }
  return el('div',{class:'auth-field'},el('label',{for:control.id,text:label}),wrap);
 }
 function passwordFields(form,newPassword=false){
  form.append(field(newPassword?'Шинэ нууц үг':'Нууц үг','password',{symbol:'lock',type:'password',autocomplete:newPassword?'new-password':'current-password',minlength:newPassword?12:1,maxlength:128,...(newPassword?{'aria-describedby':'password-hint'}:{})}));
  if(newPassword){
   form.append(el('p',{id:'password-hint',class:'auth-hint',text:'12 ба түүнээс дээш тэмдэгт ашиглана уу.'}),field('Нууц үг давтах','passwordConfirmation',{symbol:'lock',type:'password',autocomplete:'new-password',minlength:12,maxlength:128}));
   const password=form.querySelector('[name=password]'),confirmation=form.querySelector('[name=passwordConfirmation]');
   const validate=()=>confirmation.setCustomValidity(confirmation.value&&password.value!==confirmation.value?'Нууц үг таарахгүй байна.':'');
   password.addEventListener('input',validate);confirmation.addEventListener('input',validate);
  }
 }
 function submit(form,text,action){
  form.append(el('button',{class:'auth-button auth-primary',type:'submit'},el('span',{text}),icon('arrow')),status);
  formAction(form,status,async({passwordConfirmation,...data})=>{
   if(passwordConfirmation!==undefined&&passwordConfirmation!==data.password)throw new Error('Нууц үг таарахгүй байна.');
   return action(data);
  });
 }
 function welcome(){
  show(el('div',{class:'auth-welcome'},el('p',{class:'auth-eyebrow',text:'МОНГОЛ НУТГИЙН ШИМ'}),title('МАЛЧИН ЗАХ ЗЭЭЛД ТАВТАЙ МОРИЛ'),el('p',{class:'auth-intro',text:'Малчны бүтээгдэхүүнийг шууд худалдан авч, өөрийн нутгийн шимийг хуваалцаарай.'}),el('div',{class:'auth-welcome-actions'},el('p',{text:'Та юу хийхийг хүсэж байна вэ?'}),button('Нэвтрэх',()=>navigate('login'),'auth-primary','login'),button('Бүртгэл үүсгэх',()=>navigate('choose'),'auth-secondary','user'))));
 }
 function choose(){
  const choice=(type,heading,description)=>el('button',{type:'button',class:'auth-choice '+(type==='seller'?'auth-primary':'auth-secondary'),onclick:()=>navigate('register',type)},icon(type==='seller'?'seller':'user'),el('strong',{text:heading}),el('p',{text:description}),el('span',{class:'auth-choice-arrow'},icon('arrow')));
  show(el('div',{class:'auth-welcome'},back(),title('Бүртгэл үүсгэх'),el('p',{class:'auth-intro',text:'Та МАЛЧИН (борлуулагч) эсвэл ХЭРЭГЛЭГЧ (худалдан авагч) аль төрлөөр бүртгүүлэх вэ?'}),el('div',{class:'auth-choices'},choice('seller','Малчин (Борлуулагч)','Өөрийн мал, малын бүтээгдэхүүнээ борлуулах хүсэлт гаргах.'),choice('customer','Хэрэглэгч (Худалдан авагч)','Малчны бүтээгдэхүүнийг шууд худалдан авах.'))));
 }
 function smsCodeForm(result,{purpose,phone}){
  scene(true);
  let challengeId=result.challengeId;
  const reset=purpose==='reset',form=el('form',{class:'registration-form auth-form'});
  form.append(field('SMS код','code',{symbol:'lock',inputmode:'numeric',autocomplete:'one-time-code',pattern:'[0-9]{6}',minlength:6,maxlength:6}));
  if(reset)passwordFields(form,true);
  submit(form,reset?'Нууц үг шинэчлэх':'Утас баталгаажуулах',async data=>{
   await call(reset?'reset-password':'verify-phone',{method:'POST',data:{challengeId,...(reset?{phone}:{}),...data}});
   if(signal.aborted)return;await render(reset?'login':route.query.get('view'));
   if(reset)status.textContent='Нууц үг шинэчлэгдлээ. Шинээр нэвтэрнэ үү.';
  });
  const resend=button('Код дахин авах',async()=>{
   if(form.getAttribute('aria-busy')==='true')return;
   form.setAttribute('aria-busy','true');const controls=[...form.querySelectorAll('button')];controls.forEach(control=>control.disabled=true);
   try{const next=await call(reset?'forgot-password':'send-phone-verification',{method:'POST',data:reset?{phone}:{}});if(signal.aborted)return;challengeId=next.challengeId;form.querySelector('[name=code]').value='';deliveryStatus(next,'Шинэ код хүссэн. SMS-ээ шалгана уу.')}
   catch(error){if(!signal.aborted)status.textContent=error.message}finally{form.setAttribute('aria-busy','false');controls.forEach(control=>control.disabled=false)}
  },'auth-back');
  // Resend participates in the form's pending state, preventing concurrent code changes.
  form.append(resend);
  show(card(back(()=>reset?navigate('forgot'):render()),title(reset?'Нууц үг сэргээх':'Утас баталгаажуулах'),el('p',{class:'auth-description',text:'SMS-ээр ирсэн 6 оронтой кодоо оруулна уу. Код 5 минут хүчинтэй. Дахин авахын өмнө 60 секунд хүлээнэ үү.'}),form));
  deliveryStatus(result,reset?'Бүртгэлтэй дугаар бол SMS код илгээгдэнэ.':'SMS-ээр ирсэн кодоо оруулна уу.');
 }
 function credentialForm(action){
  const register=action==='register',forgot=action==='forgot-password';
  const heading=register?(seller?'Малчны бүртгэл':'Хэрэглэгчийн бүртгэл'):forgot?'Нууц үг сэргээх':'Нэвтрэх';
  const form=el('form',{class:'registration-form auth-form'});
  if(register)form.append(field('Овог','lastName',{autocomplete:'family-name',maxlength:49}),field('Нэр','firstName',{autocomplete:'given-name',maxlength:49}));
  form.append(field('Утасны дугаар','phone',{symbol:'user',type:'tel',autocomplete:'tel',inputmode:'tel',pattern:'(?:[+]976)?[0-9]{8}',minlength:8,maxlength:12,placeholder:'+976 8 оронтой дугаар'}));
  if(!forgot)passwordFields(form,register);
  if(!register&&!forgot)form.append(el('button',{type:'button',class:'auth-forgot',text:'Нууц үг мартсан',onclick:()=>navigate('forgot')}));
  submit(form,register?'Бүртгэл үүсгэх':forgot?'SMS код авах':'Нэвтрэх',async data=>{
   const result=await call(action,{method:'POST',data});if(signal.aborted)return;
   if(forgot)smsCodeForm(result,{purpose:'reset',phone:data.phone});
   else if(register){setSellerIntent(result.user.id,seller);api.navigate('/account?view='+(seller?'onboarding':'verify'),{replace:true})}
   else await render('login');
  });
  const copy=register?(seller?'Бүртгэл үүсгэж, утсаа SMS кодоор баталгаажуулна. Дараагийн алхамд байршлаа бөглөнө.':'Утасны дугаараа SMS кодоор баталгаажуулаад бүтээгдэхүүн сонгож, захиалгаа өгөөрэй.'):forgot?'Бүртгэлтэй утасны дугаараа оруулна уу. Нууц үг сэргээх SMS код хүснэ.':'Малчин болон хэрэглэгч аль аль нь утасны дугаараараа нэвтэрнэ.';
  show(card(back(()=>navigate(register?'choose':forgot?'login':'')),register?el('div',{class:'auth-account-icon'},icon(seller?'seller':'user')):null,title(heading),el('p',{class:'auth-description',text:copy}),form,register&&seller?el('p',{class:'auth-hint',text:'Зар нийтлэх эрх администраторын зөвшөөрлөөр нээгдэнэ.'}):!register&&!forgot?el('div',{class:'auth-switch'},'Бүртгэлгүй юу? ',el('button',{type:'button',text:'Бүртгэл үүсгэх',onclick:()=>navigate('choose')})):null));
 }
 async function render(guestView=route.query.get('view')){
  show(card(el('p',{role:'status',text:'Ачаалж байна…'})));
  try{
   const {user}=await call('me');if(signal.aborted)return;
   api.onSession?.(user);scene(!user?.verified);
   if(!user){if(guestView==='register')credentialForm('register');else if(['choose','onboarding'].includes(guestView))choose();else if(guestView==='forgot')credentialForm('forgot-password');else if(guestView==='login')credentialForm('login');else welcome();return}
   const onboarding=guestView==='onboarding';
   if(onboarding&&user.canSell){setSellerIntent(user.id,false);api.navigate('/seller/listings',{replace:true});return}
   if(onboarding)setSellerIntent(user.id,true);
   if(user.verified&&sellerIntent(user.id)&&!onboarding&&['login','verify'].includes(guestView)){api.navigate('/account?view=onboarding',{replace:true});return}
   if(onboarding&&user.verified){
    const panel=el('div',{class:'onboarding-workspace'},workspaceHeading('Малчны хүсэлт','Байршил, бүтээгдэхүүний мэдээллээ илгээж борлуулах эрх авна.',[link('← Миний бүртгэл','/account','btn btn-outline')]));
    show(panel);childView=api.mountSeller(panel,{user,onSubmitted:()=>setSellerIntent(user.id,false)});return;
   }
   if(user.verified){
    const logout=el('button',{class:'btn btn-outline',text:'Гарах',onclick:async event=>{const control=event.currentTarget;control.disabled=true;try{await call('logout',{method:'POST',data:{}});if(signal.aborted)return;api.onSession?.(null);api.navigate('/account?view=login',{replace:true})}catch(error){if(!signal.aborted)status.textContent=error.message;control.disabled=false}}});
    let application=null,applicationUnavailable=false;if(!user.canSell&&api.getSellerAccount){try{({application}=await api.getSellerAccount({signal}))}catch{applicationUnavailable=true}}
    if(signal.aborted)return;show();accountDashboard(host,user,{logout,application,applicationUnavailable});host.append(status);return;
   }
   const panel=card(title(onboarding?'Малчны бүртгэл':'Миний бүртгэл'),el('h2',{text:user.name}),el('p',{class:'auth-email',text:user.phone||user.email}),el('p',{class:'auth-verification',text:user.phone?(user.phoneVerified?'Утас баталгаажсан':'Утас баталгаажаагүй'):(user.emailVerified?'Имэйл баталгаажсан':'Имэйл баталгаажаагүй')}));
   show(panel);
   if(!user.verified)panel.append(el('p',{class:'auth-description',text:user.phone?(onboarding?'Утсаа баталгаажуулсны дараа энд байршлаа бөглөж үргэлжлүүлнэ.':'Захиалга өгөхийн өмнө утсаа SMS кодоор баталгаажуулна уу.'):'Өмнөх бүртгэлийн имэйлээ баталгаажуулна уу.'}),button(user.phone?'SMS код авах':'Баталгаажуулах имэйл авах',async event=>{
    const control=event.currentTarget;control.disabled=true;try{const result=await call(user.phone?'send-phone-verification':'send-verification',{method:'POST',data:{}});if(!signal.aborted){if(user.phone)smsCodeForm(result,{purpose:'verify',phone:user.phone});else deliveryStatus(result,'Баталгаажуулах холбоос имэйлээр илгээгдлээ.')}}catch(error){if(!signal.aborted)status.textContent=error.message}finally{control.disabled=false}
   }));
   panel.append(el('div',{class:'auth-account-links'},...(!onboarding?[link('Малчны бүртгэл','/account?view=onboarding','auth-button auth-secondary')]:[]),link('Миний захиалга','/orders','auth-button auth-secondary')));
   if(user.role==='admin')panel.append(link('Удирдлага','/admin','auth-button auth-secondary'));
   panel.append(button('Гарах',async event=>{const control=event.currentTarget;control.disabled=true;try{await call('logout',{method:'POST',data:{}});if(!signal.aborted){api.onSession?.(null);api.navigate('/account?view=login',{replace:true})}}catch(error){if(!signal.aborted)status.textContent=error.message}finally{control.disabled=false}},'auth-back'),status);
  }catch(error){if(!signal.aborted)show(card(title('Түр алдаа гарлаа'),el('p',{role:'alert',text:error.message}),button('Дахин ачаалах',()=>render(guestView))))}
 }
 const action=route.query.get('action'),token=route.query.get('token');
 if(['verify','reset'].includes(action)&&token){
  history.replaceState(null,'',location.pathname+location.search+'#/account');
  const form=el('form',{class:'registration-form auth-form'});
  if(action==='reset')passwordFields(form,true);
  submit(form,'Баталгаажуулах',async data=>{await call(action==='verify'?'verify-email':'reset-password',{method:'POST',data:{token,...data}});if(!signal.aborted){await render('login');status.textContent='Амжилттай. Шинээр нэвтэрнэ үү.'}});
  show(card(back(()=>navigate('login')),title(action==='verify'?'Имэйл баталгаажуулах':'Нууц үг шинэчлэх'),el('p',{class:'auth-description',text:action==='verify'?'Бүртгэлээ баталгаажуулахын тулд доорх товчийг дарна уу.':'Шинэ нууц үгээ оруулаад дахин нэвтэрнэ үү.'}),form));
 }else render();
 return {dispose:()=>{controller.abort();childView?.dispose()}};
}
