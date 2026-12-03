import {el} from '../../../framework/index.js';
import {breadcrumb} from '../../../shared/ui/page.js';

export function registrationPage(target,{onRegister}){
 const input=(label,name,props)=>el('label',{},label,el('input',{name,required:true,...props}));
 const form=el('form',{class:'registration-form',onsubmit:event=>{
  event.preventDefault();
  if(!event.currentTarget.reportValidity())return;
  const values=new FormData(event.currentTarget);
  onRegister({fullName:values.get('name'),phone:values.get('phone'),province:values.get('province'),district:values.get('district')});
 }});
 form.append(
  el('h2',{text:'Таны мэдээлэл'}),
  input('Овог, нэр','name',{autocomplete:'name',minlength:2,placeholder:'Нэрээ оруулна уу'}),
  input('Утасны дугаар','phone',{type:'tel',inputmode:'numeric',autocomplete:'tel',pattern:'[0-9]{8}',title:'8 оронтой утасны дугаар',placeholder:'99xxxxxx'}),
  el('div',{class:'form-row'},
   input('Аймаг','province',{autocomplete:'address-level1',placeholder:'Архангай'}),
   input('Сум','district',{autocomplete:'address-level2',placeholder:'Цэнхэр'})),
  el('label',{class:'checkbox-label'},
   el('input',{type:'checkbox',required:true,name:'acknowledge'}),
   el('span',{text:'Мэдээллийг энэ хөтөчид хадгалахыг зөвшөөрч байна. Серверт илгээхгүй.'})),
  el('button',{class:'registration-submit',type:'submit'},'Мэдээллээ шалгах ',el('span',{'aria-hidden':'true',text:'→'})));
 const host=el('section',{class:'registration-form-card'},form);
 const intro=el('section',{class:'registration-intro','aria-labelledby':'registration-title'},
  breadcrumb('Малчнаар бүртгүүлэх'),
  el('p',{class:'registration-eyebrow',text:'МАЛЧНААС ШУУД ТАНЫ ГЭРТ'}),
  el('h1',{id:'registration-title',text:'Малчнаар бүртгүүлэх'}),
  el('p',{class:'registration-description',text:'Өөрийн мал, мах, сүү, цагаан идээг танилцуулж, худалдан авагчидтай холбогдох эхний алхам.'}),
  el('div',{class:'registration-art'},el('img',{src:'/images/hero-approved-landscape.png',alt:'Монголын тал нутаг дахь мал, гэр, мах сүүний бүтээгдэхүүн',width:760,height:448})));
 target.append(el('div',{class:'registration-layout'},intro,host));
 return {};
}
