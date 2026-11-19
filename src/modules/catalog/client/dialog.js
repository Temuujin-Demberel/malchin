import {el,mount,useState,useEffect} from '../../../framework/index.js';
import {money} from '../../../shared/format.js';
/** Hook-driven leaf views demonstrate React-style state/effect ownership in real UI. */
export function productView(target, product){
  return mount(target,()=>{
    const [requested,setRequested]=useState(false);
    useEffect(()=>{target.dataset.productId=String(product.id);return()=>{delete target.dataset.productId}},[product.id]);
    return el('div',{},el('img',{class:'modal-photo',src:product.image,alt:product.title,width:640,height:337}),el('div',{class:'modal-body'},
      el('p',{class:'eyebrow',text:'МАЛЧНААС ШУУД · ДИЗАЙНЫ ЖИШЭЭ'}),el('h2',{text:product.title}),el('strong',{class:'price modal-price',text:money(product.price)}),el('p',{text:product.note}),
      el('div',{class:'modal-specs'},el('span',{text:product.weight}),el('span',{text:product.location}),el('span',{text:product.seller})),
      requested?el('p',{class:'demo-feedback',role:'status',text:'Загварын үйлдэл. Бодит захиалга илгээгдээгүй.'}):el('button',{class:'btn btn-primary',text:'Захиалгын жишээ →',onclick:()=>setRequested(true)})));
  });
}
