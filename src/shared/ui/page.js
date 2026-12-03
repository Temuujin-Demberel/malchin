import {el} from '../../framework/index.js';
export const link=(text,path,className='')=>el('a',{href:'#'+path,text,class:className});
export function breadcrumb(title){return el('nav',{class:'page-breadcrumb','aria-label':'Хуудасны зам'},link('Нүүр','/'),el('span',{'aria-hidden':'true',text:'/'}),el('span',{'aria-current':'page',text:title}))}
export function heading(title,description){return el('div',{class:'page-heading'},el('div',{},el('p',{class:'eyebrow',text:'МОНГОЛ НУТГИЙН ШИМ'}),el('h1',{text:title}),el('p',{text:description})))}
export const notice=()=>el('p',{class:'sample-notice',text:'Жишиг зарыг бодитоор захиалахгүй. Бусад зарын хүсэлтийг малчин баталгаажуулна. Цахим төлбөрийн үйлчилгээ холбогдоогүй.'});
export function field(label,name,options){return el('label',{},label,el('select',{name},options.map(([value,text])=>el('option',{value,text}))))}

export function missingPage(target){target.append(breadcrumb('Олдсонгүй'),heading('Хуудас олдсонгүй','Холбоосоо шалгах эсвэл бүтээгдэхүүний жагсаалт руу буцна уу.'),link('Бүтээгдэхүүн үзэх','/products','btn btn-primary'));return {}}
