import {el} from '../../framework/index.js';
export const input=(label,name,props={})=>el('label',{},label,el('input',{name,required:true,...props}));
export function feedback(){return el('p',{class:'form-feedback',role:'status','aria-live':'polite',tabindex:-1})}
export function formAction(form,status,action){
 form.addEventListener('submit',async event=>{event.preventDefault();if(form.getAttribute('aria-busy')==='true'||!form.reportValidity())return;
  form.setAttribute('aria-busy','true');const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);status.textContent='Илгээж байна…';
  try{await action(Object.fromEntries(new FormData(form)))}catch(error){if(error.name!=='AbortError'){status.textContent=error.message;status.focus()}}
  finally{form.setAttribute('aria-busy','false');buttons.forEach(b=>b.disabled=false)}
 });return form;
}
