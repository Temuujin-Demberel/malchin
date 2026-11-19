import {createPersistedList} from '../../../shared/browser-state.js';
/** Orders owns local drafts. These commands do not submit real orders. */
export function createOrdersStore(options={}){
 const validProduct=id=>Number.isSafeInteger(id)&&id>0;
 const validDelivery=value=>['pickup','delivery'].includes(value);
 const valid=d=>d&&typeof d.id==='string'&&validProduct(d.productId)&&validDelivery(d.delivery);
 const state=createPersistedList('malchin:drafts',valid,options);
 const newId=options.newId??(()=>crypto.randomUUID());
 return {drafts:()=>state.get().map(draft=>({...draft})),addDraft(productId,delivery){
  if(!validProduct(productId)||!validDelivery(delivery))return;
  state.set(items=>[...items,{id:newId(),productId,delivery}]);
 },removeDraft(id){state.set(items=>items.filter(item=>item.id!==id))},dispose:state.dispose};
}
