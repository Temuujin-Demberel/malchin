import {createSignal} from '../../../framework/index.js';
import {loadCatalog} from './data.js';
/** Catalog owns request lifecycle; obsolete responses cannot publish after abort. */
export function createCatalogResource(){
 const [status,setStatus]=createSignal('loading');let request,disposed=false;
 return {status,async refresh(){
  if(disposed)return;
  request?.abort();const current=request=new AbortController();setStatus('loading');
  try{await loadCatalog({signal:current.signal});if(!current.signal.aborted)setStatus('ready')}
  catch{if(!current.signal.aborted)setStatus('error')}
 },dispose(){disposed=true;request?.abort()}};
}
