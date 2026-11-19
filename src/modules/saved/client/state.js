import {createPersistedList} from '../../../shared/browser-state.js';
/** Saved owns product IDs only; it never mutates catalog data. */
export function createSavedStore(options){
 const valid=id=>Number.isSafeInteger(id)&&id>0;
 const state=createPersistedList('malchin:favorites',valid,options);
 return {favorites:()=>state.get().slice(),favorite(id,liked){
  if(!valid(id))return;
  state.set(ids=>liked?[...new Set([...ids,id])]:ids.filter(value=>value!==id));
 },dispose:state.dispose};
}
