import {el} from '../../../framework/index.js';
import {findProduct} from '../../catalog/client/index.js';
import {money} from '../../../shared/format.js';
import {link,breadcrumb,heading} from '../../../shared/ui/page.js';
/** Drafts contain catalog IDs and fulfillment preference only; no customer personal data. */
export function ordersPage(target,api){
 const content=el('section',{class:'order-list','aria-label':'Захиалгын нооргууд'});
 target.append(breadcrumb('Захиалга'),heading('Захиалгын ноорог','Энэ хөтөчид хадгалсан нооргоо эндээс хараарай.'),el('p',{class:'sample-notice',text:'Бодит захиалга, хүргэлт, төлбөр үүсээгүй. Харагдаж буй үнэ нь каталогийн одоогийн үнэ бөгөөд баталгаажсан захиалгын дүн биш.'}),content);
 return {update(){const drafts=api.drafts();content.replaceChildren();if(!drafts.length){content.append(el('div',{class:'empty-state'},el('h2',{text:'Одоогоор захиалгын ноорог алга'}),el('p',{text:'Бүтээгдэхүүнээ сонгоод хүлээн авах хэлбэрээ тохируулаарай.'}),link('Бүтээгдэхүүн үзэх','/products','btn btn-primary')));return}
  for(const draft of drafts){const p=findProduct(draft.productId);if(!p){
   content.append(el('article',{class:'order-row order-unavailable surface-panel'},el('div',{},el('span',{class:'status-pill',text:'Ноорог · Бүтээгдэхүүн боломжгүй'}),el('h2',{text:`Бүтээгдэхүүн #${draft.productId}`}),el('p',{text:'Энэ бүтээгдэхүүн одоогоор нийтэд харагдахгүй байна. Үнэ, худалдан авах боломжийг баталгаажуулах боломжгүй.'})),el('div',{class:'order-actions'},el('button',{class:'text-button',text:'Ноорог устгах',onclick:()=>api.removeDraft(draft.id)}))));
   continue;
  }
   content.append(el('article',{class:'order-row surface-panel'},el('img',{src:p.image,alt:p.title,width:88,height:88}),el('div',{},el('span',{class:'status-pill',text:'Ноорог · Илгээгээгүй'}),el('h2',{},link(p.title,'/products/'+p.id)),el('p',{text:`${p.seller} · ${p.location}`}),el('p',{text:draft.delivery==='delivery'?'Хүргэлтээр авах':'Өөрөө очиж авах'})),el('div',{class:'order-actions'},el('strong',{class:'price',text:money(p.price)}),el('br'),el('button',{class:'text-button',text:'Ноорог устгах','aria-label':p.title+' ноорог устгах',onclick:()=>api.removeDraft(draft.id)}))));
  }
 }};
}
