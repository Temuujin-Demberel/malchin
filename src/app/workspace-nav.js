import {el} from '../framework/index.js';
import {link} from '../shared/ui/page.js';

export function workspaceNav(user,path){
 const items=[['Миний бүртгэл','/account'],['Миний захиалга','/orders'],['Хадгалсан','/saved']];
 if(user.canSell)items.push(['Миний зарууд','/seller/listings'],['Ирсэн захиалга','/seller/orders']);
 if(user.role==='admin')items.push(['Удирдлага','/admin'],['Захиалгын хяналт','/admin/orders']);
 return [el('div',{class:'workspace-identity'},el('span',{class:'workspace-avatar','aria-hidden':'true',text:(user.firstName||user.name).slice(0,1)}),el('strong',{text:user.firstName||user.name}),el('small',{text:user.role==='admin'?'Администратор':user.canSell?'Малчин · Борлуулагч':'Худалдан авагч'})),
 el('nav',{'aria-label':'Миний орон зай'},...items.map(([label,url])=>{const a=link(label,url,'workspace-nav-link');if(path===url)a.setAttribute('aria-current','page');return a})),link('← Бүтээгдэхүүн үзэх','/products','workspace-store-link')];
}
