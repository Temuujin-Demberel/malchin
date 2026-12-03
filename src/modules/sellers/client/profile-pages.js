import {el} from '../../../framework/index.js';
import {breadcrumb} from '../../../shared/ui/page.js';

const displayPhone=phone=>phone.replace(/(\d{2})(\d{2})(\d{2})(\d{2})/,'$1 $2 $3 $4');
const initials=name=>name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toLocaleUpperCase('mn-MN');

export function sellerInfoPage(target,{profile,storageError,onEdit}){
 const page=el('section',{class:'seller-info-page'});
 page.append(breadcrumb('Малчны мэдээлэл'));
 if(!profile){
  page.append(el('section',{class:'seller-profile-empty'},
   el('p',{class:'seller-profile-kicker',text:'МАЛЧИН ӨРХИЙН МЭДЭЭЛЭЛ'}),
   el('h1',{text:'Бүртгэл олдсонгүй'}),
   el('p',{text:'Малчны мэдээллээ бүртгүүлж, өөрийн хуудсаа үүсгэнэ үү.'}),
   storageError?el('p',{class:'seller-profile-error',role:'alert',text:'Өмнөх мэдээллийг энэ хөтчөөс уншиж чадсангүй.'}):null,
   el('a',{class:'seller-profile-button seller-profile-button-primary',href:'#/sell',text:'Малчнаар бүртгүүлэх'}),
   el('a',{class:'seller-profile-button seller-profile-button-secondary',href:'#/information-page',text:'Малын зарын мэдээлэл оруулах'})));
  target.append(page);return {};
 }
 const summary=el('section',{class:'seller-profile-card'},
  el('div',{class:'seller-profile-monogram','aria-hidden':'true',text:initials(profile.fullName)}),
  el('p',{class:'seller-profile-kicker',text:'МАЛЧИН ӨРХИЙН МЭДЭЭЛЭЛ'}),
  el('h1',{text:profile.fullName}),
  el('p',{class:'seller-profile-location',text:`${profile.province} аймаг · ${profile.district} сум`}),
  el('dl',{class:'seller-profile-details'},
   el('div',{},el('dt',{text:'Овог, нэр'}),el('dd',{text:profile.fullName})),
   el('div',{},el('dt',{text:'Байршил'}),el('dd',{text:`${profile.province}, ${profile.district}`})),
   el('div',{},el('dt',{text:'Утасны дугаар'}),el('dd',{},el('a',{href:`tel:+976${profile.phone}`,text:displayPhone(profile.phone)})))),
  el('p',{class:'seller-profile-storage-note',text:'Энэ мэдээлэл зөвхөн таны хөтөчид хадгалагдсан. Серверт илгээгдээгүй.'}));
 if(storageError)summary.append(el('p',{class:'seller-profile-error',role:'alert',text:'Хөтчийн хадгалалтад алдаа гарлаа. Мэдээлэл түр хугацаанд энэ хуудсанд харагдана.'}));
 page.append(summary,
  el('div',{class:'seller-profile-actions'},
   el('button',{class:'seller-profile-button seller-profile-button-secondary seller-profile-edit',type:'button',text:'Мэдээлэл засах',onclick:onEdit}),
   el('a',{class:'seller-profile-button seller-profile-button-primary seller-profile-listing',href:'#/information-page'},'Малын зарын мэдээлэл оруулах ',el('span',{'aria-hidden':'true',text:'→'}))));
 target.append(page);return {};
}

export function sellerChangePage(target,{profile,onSave}){
 const page=el('section',{class:'seller-change-page'});
 const form=el('form',{class:'seller-change-form',onsubmit:event=>{
  event.preventDefault();
  if(!event.currentTarget.reportValidity())return;
  const values=new FormData(event.currentTarget);
  onSave({fullName:values.get('fullName'),phone:values.get('phone'),province:values.get('province'),district:values.get('district')});
 }});
 const input=(title,name,value,props={})=>el('label',{},title,el('input',{name,value,required:true,...props}));
 form.append(
  el('div',{class:'seller-change-heading'},el('div',{},el('p',{class:'seller-profile-kicker',text:'МАЛЧНЫН УДИРДЛАГА'}),el('h1',{text:'Мэдээллээ засах'})),el('p',{text:'Энд хийсэн өөрчлөлт таны хөтөчид хадгалагдана.'})),
  el('section',{class:'seller-change-section'},
   el('div',{class:'seller-change-section-heading'},el('span',{text:'01'}),el('div',{},el('h2',{text:'Бүртгэлийн мэдээлэл'}),el('p',{text:'Малчны хуудсанд харагдах мэдээллээ шинэчилнэ үү.'}))),
   el('div',{class:'seller-change-fields'},
    input('Овог, нэр','fullName',profile.fullName,{minlength:'2',autocomplete:'name'}),
    input('Утасны дугаар','phone',profile.phone,{type:'tel',inputmode:'numeric',pattern:'[0-9]{8}',title:'8 оронтой утасны дугаар',autocomplete:'tel'}),
    input('Аймаг','province',profile.province,{autocomplete:'address-level1'}),
    input('Сум','district',profile.district,{autocomplete:'address-level2'}))),
  el('div',{class:'seller-change-actions'},
   el('a',{class:'seller-profile-button seller-profile-button-secondary',href:'#/malchin-info',text:'Буцах'}),
   el('button',{class:'seller-profile-button seller-profile-button-primary',type:'submit',text:'Өөрчлөлт хадгалах'})));
 page.append(breadcrumb('Мэдээлэл засах'),form);target.append(page);return {};
}
