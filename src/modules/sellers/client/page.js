import {el,mount,useState,useEffect} from '../../../framework/index.js';
import {breadcrumb,heading,field} from '../../../shared/ui/page.js';
// Category choices are supplied by the composition root, avoiding a reverse module dependency.
export function registrationPage(target,{categories}){
 const host=el('section',{class:'surface-panel'});
 target.append(breadcrumb('Малчнаар бүртгүүлэх'),el('div',{class:'registration-layout'},el('div',{},heading('Малчнаар бүртгүүлэх','Хотныхоо шимийг хэрэглэгчдэд шууд хүргээрэй.'),el('p',{text:'Өөрийн мал, мах, сүү, цагаан идээг танилцуулж, худалдан авагчидтай холбогдох эхний алхам.'}),el('img',{class:'registration-art',src:'/images/hero-approved-landscape.png',alt:'Монгол нутгийн мал аж ахуй',width:760,height:448}),el('p',{class:'sample-notice',text:'Бүртгэлийн урьдчилсан маягт. Энэ хувилбар мэдээллийг серверт илгээхгүй, хэрэглэгчийн эрх үүсгэхгүй.'})),host));
 const dispose=mount(host,()=>{
  const [done,setDone]=useState(false);useEffect(()=>{if(done)host.querySelector('[role=status]')?.focus()},[done]);
  if(done)return el('div',{class:'form-success',role:'status',tabindex:-1},el('h2',{text:'Мэдээлэл зөв бөглөгдлөө'}),el('p',{text:'Энэ бол маягтын шалгалтын үр дүн. Бодит бүртгэл үүсээгүй, таны мэдээлэл хадгалагдаагүй.'}),el('button',{class:'btn btn-outline',text:'Дахин бөглөх',onclick:()=>setDone(false)}));
  const input=(label,name,props)=>el('label',{},label,el('input',{name,required:true,...props}));
  return el('form',{class:'registration-form',onsubmit:event=>{event.preventDefault();if(event.currentTarget.reportValidity())setDone(true)}},el('h2',{text:'Таны мэдээлэл'}),input('Овог, нэр','name',{autocomplete:'name',minlength:2,placeholder:'Нэрээ оруулна уу'}),input('Утасны дугаар','phone',{type:'tel',autocomplete:'tel',pattern:'[0-9]{8}',title:'8 оронтой утасны дугаар',placeholder:'99xxxxxx'}),el('div',{class:'form-row'},input('Аймаг','province',{autocomplete:'address-level1',placeholder:'Архангай'}),input('Сум','district',{autocomplete:'address-level2',placeholder:'Цэнхэр'})),field('Бүтээгдэхүүний төрөл','category',categories.filter(c=>c.id!=='all').map(c=>[c.id,c.title])),el('label',{class:'checkbox-label'},el('input',{type:'checkbox',required:true,name:'acknowledge'}),'Энэ нь туршилтын маягт бөгөөд бодит бүртгэл үүсэхгүйг ойлголоо.'),el('button',{class:'btn btn-primary',type:'submit',text:'Мэдээллээ шалгах →'}));
 });return {dispose};
}
