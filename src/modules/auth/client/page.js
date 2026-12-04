import {el} from '../../../framework/index.js';
import {link} from '../../../shared/ui/page.js';
import {feedback,formAction} from '../../../shared/ui/forms.js';
import {apiRequest} from '../../../shared/client/api.js';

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
 // A non-secret, user-scoped UI preference resumes the chosen flow after email links.
 // It never grants seller access; the server checks verification and approval.
 const intentKey=id=>'malchin:onboarding:'+id;
 function sellerIntent(id){try{return localStorage.getItem(intentKey(id))==='seller'}catch{return false}}
 function setSellerIntent(id,enabled){try{if(enabled)localStorage.setItem(intentKey(id),'seller');else localStorage.removeItem(intentKey(id))}catch{/* Storage is optional; the account step remains directly accessible. */}}
 const navigate=(view,type)=>api.navigate('/account'+(view?'?view='+view+(type?'&type='+type:''):''));
 const button=(text,action,style='auth-primary',symbol='arrow')=>el('button',{type:'button',class:'auth-button '+style,onclick:action},el('span',{text}),icon(symbol));
 const back=(action=()=>navigate())=>button('Буцах',action,'auth-back','back');
 const title=text=>el('h1',{class:'auth-title',text,tabindex:-1});
 function show(...children){childView?.dispose();childView=null;status.replaceChildren();host.replaceChildren(...children)}
 function card(...children){return el('div',{class:'auth-card'},...children)}
 function deliveryStatus(result,message){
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
 function emailForm(action){
  const register=action==='register',forgot=action==='forgot-password';
  const heading=register?(seller?'Малчны бүртгэл':'Хэрэглэгчийн бүртгэл'):forgot?'Нууц үг сэргээх':'Нэвтрэх';
  const form=el('form',{class:'registration-form auth-form'});
  if(register)form.append(field('Овог, нэр','name',{autocomplete:'name',minlength:2,maxlength:100}));
  form.append(field('Имэйл','email',{symbol:'mail',type:'email',autocomplete:'email',maxlength:254,placeholder:'name@example.com',autocapitalize:'none',spellcheck:'false'}));
  if(!forgot)passwordFields(form,register);
  if(!register&&!forgot)form.append(el('button',{type:'button',class:'auth-forgot',text:'Нууц үг мартсан',onclick:()=>navigate('forgot')}));
  submit(form,register?'Бүртгэл үүсгэх':forgot?'Сэргээх холбоос авах':'Нэвтрэх',async data=>{
   const result=await call(action,{method:'POST',data});if(signal.aborted)return;
   if(forgot)deliveryStatus(result,'Бүртгэл байгаа бол сэргээх холбоос имэйлээр илгээгдэнэ.');
   else if(register){setSellerIntent(result.user.id,seller);api.navigate('/account?view='+(seller?'onboarding':'verify'),{replace:true})}
   else await render('login');
  });
  const copy=register?(seller?'Эхлээд бүртгэл үүсгэж, имэйлээ баталгаажуулна. Дараа нь утас, байршлаа бөглөж малчны хүсэлтээ илгээнэ.':'Имэйлээ баталгаажуулаад бүтээгдэхүүн сонгож, захиалгаа өгөөрэй.'):forgot?'Бүртгэлтэй имэйлээ оруулна уу. Нууц үг сэргээх холбоос илгээнэ.':'Малчин болон хэрэглэгч аль аль нь имэйл хаягаараа нэвтэрнэ.';
  show(card(back(()=>navigate(register?'choose':forgot?'login':'')),register?el('div',{class:'auth-account-icon'},icon(seller?'seller':'user')):null,title(heading),el('p',{class:'auth-description',text:copy}),form,register&&seller?el('p',{class:'auth-hint',text:'Зар нийтлэх эрх администраторын зөвшөөрлөөр нээгдэнэ.'}):!register&&!forgot?el('div',{class:'auth-switch'},'Бүртгэлгүй юу? ',el('button',{type:'button',text:'Бүртгэл үүсгэх',onclick:()=>navigate('choose')})):null));
 }
 async function render(guestView=route.query.get('view')){
  show(card(el('p',{role:'status',text:'Ачаалж байна…'})));
  try{
   const {user}=await call('me');if(signal.aborted)return;
   if(!user){if(guestView==='register')emailForm('register');else if(['choose','onboarding'].includes(guestView))choose();else if(guestView==='forgot')emailForm('forgot-password');else if(guestView==='login')emailForm('login');else welcome();return}
   const onboarding=guestView==='onboarding';
   if(onboarding)setSellerIntent(user.id,true);
   if(user.emailVerified&&sellerIntent(user.id)&&!onboarding){api.navigate('/account?view=onboarding',{replace:true});return}
   if(onboarding&&user.emailVerified){
    const panel=card(link('← Миний бүртгэл','/account','auth-button auth-back'),title('Малчны бүртгэл'));
    show(panel);childView=api.mountSeller(panel,{user,onSubmitted:()=>setSellerIntent(user.id,false)});return;
   }
   const panel=card(title(onboarding?'Малчны бүртгэл':'Миний бүртгэл'),el('h2',{text:user.name}),el('p',{class:'auth-email',text:user.email}),el('p',{class:'auth-verification',text:user.emailVerified?'Имэйл баталгаажсан':'Имэйл баталгаажаагүй'}));
   show(panel);
   if(!user.emailVerified)panel.append(el('p',{class:'auth-description',text:onboarding?'Имэйлээ баталгаажуулаад дахин нэвтэрнэ үү. Дараагийн алхамд утас, байршлаа бөглөнө.':'Захиалга өгөхийн өмнө имэйлээ баталгаажуулна уу.'}),button('Баталгаажуулах имэйл авах',async event=>{
    const control=event.currentTarget;control.disabled=true;try{const result=await call('send-verification',{method:'POST',data:{}});if(!signal.aborted)deliveryStatus(result,'Баталгаажуулах холбоос имэйлээр илгээгдлээ.')}catch(error){if(!signal.aborted)status.textContent=error.message}finally{control.disabled=false}
   }));
   panel.append(el('div',{class:'auth-account-links'},...(!onboarding?[link('Малчны бүртгэл','/account?view=onboarding','auth-button auth-secondary')]:[]),link('Миний захиалга','/orders','auth-button auth-secondary')));
   if(user.role==='admin')panel.append(link('Удирдлага','/admin','auth-button auth-secondary'));
   panel.append(button('Гарах',async event=>{const control=event.currentTarget;control.disabled=true;try{await call('logout',{method:'POST',data:{}});if(!signal.aborted)await render('login')}catch(error){if(!signal.aborted)status.textContent=error.message}finally{control.disabled=false}},'auth-back'),status);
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
