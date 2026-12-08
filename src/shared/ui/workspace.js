import {el} from '../../framework/index.js';

export function workspaceHeading(title,description,actions=[]){
 return el('div',{class:'workspace-heading'},el('div',{},el('p',{class:'workspace-eyebrow',text:'МАЛЧИН / МИНИЙ ОРОН ЗАЙ'}),el('h1',{text:title}),el('p',{class:'workspace-description',text:description})),el('div',{class:'workspace-actions'},...actions));
}
export function emptyState(title,description,action){
 return el('div',{class:'workspace-empty empty-state'},el('span',{class:'empty-symbol','aria-hidden':'true',text:'◇'}),el('h2',{text:title}),el('p',{text:description}),action||null);
}
