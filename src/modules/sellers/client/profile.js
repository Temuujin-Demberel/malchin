import {createSignal} from '../../../framework/index.js';

const storageKey='malchin:seller-profile';
const validProfile=value=>value&&typeof value.fullName==='string'&&value.fullName.trim().length>=2&&typeof value.phone==='string'&&/^[0-9]{8}$/.test(value.phone)&&typeof value.province==='string'&&value.province.trim()&&typeof value.district==='string'&&value.district.trim();
const normalizeProfile=value=>({fullName:value.fullName.trim(),phone:value.phone.trim(),province:value.province.trim(),district:value.district.trim()});

export function createSellerProfileStore(options={}){
 let storage=options.storage,storageError=null,initial=null;
 if(storage===undefined){try{storage=globalThis.localStorage}catch(error){storageError=error}}
 if(storage){
  try{
   const saved=storage.getItem(storageKey);
   if(saved!==null){const value=JSON.parse(saved);if(validProfile(value))initial=normalizeProfile(value);else storageError=new Error('Stored seller profile is invalid')}
  }catch(error){storageError=error}
 }
 const [profile,setProfile]=createSignal(initial),[error,setError]=createSignal(storageError);
 return {
  profile:()=>profile(),
  error:()=>error(),
  save(value){
   if(!validProfile(value))throw new TypeError('Invalid seller profile');
   const next=normalizeProfile(value);
   setProfile(next);
   try{
    if(!storage)throw new Error('Browser storage is unavailable');
    storage.setItem(storageKey,JSON.stringify(next));setError(null);
   }catch(storageFailure){setError(storageFailure)}
   return next;
  },
 };
}
