import {el} from '../../../framework/index.js';
import {breadcrumb} from '../../../shared/ui/page.js';

const animalTypes=['Хонь','Ямаа','Үхэр','Адуу','Тэмээ','Бусад'];
const imageTypes=['image/jpeg','image/png','image/webp'];
const maxPhotos=5,maxPhotoSize=10*1024*1024;
const formatPrice=value=>{
 const price=value.trim(),amount=Number(price);
 return !price?'—':Number.isFinite(amount)?`${new Intl.NumberFormat('mn-MN',{maximumFractionDigits:2}).format(amount)} ₮`:price;
};

function labeledField(title,control,{required=false,optional=false}={}){
 return el('label',{class:'information-field'},title,required?el('em',{},'*'):null,optional?el('span',{class:'information-optional',text:' / заавал биш'}):null,control);
}
function informationIcon(path){
 return el('svg',{viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'},...path.map(d=>el('path',{d})));
}

export function informationPage(target){
 const controller=new AbortController(),photos=[],details={type:'',weight:'',age:'',sex:'',quantity:'1',price:'',description:''};
 const listen=(node,type,handler)=>node.addEventListener(type,handler,{signal:controller.signal});
 const page=el('section',{class:'information-page'});
 const title=el('h1',{text:'Малын мэдээлэл нэмэх'});
 const description=el('p',{class:'information-intro',text:'Зургаа оруулаад, малынхаа үндсэн мэдээллийг бөглөөрэй.'});
 const steps=el('div',{class:'information-steps','aria-label':'Мэдээлэл оруулах алхам'});
 const stepNodes=[['Зураг оруулах','5 хүртэл зураг'],['Мэдээлэл шалгах','Үндсэн мэдээлэл'],['Урьдчилан харах','Эцсийн шалгалт']].map(([label,hint],index)=>el('div',{},el('span',{text:String(index+1)}),el('p',{},el('strong',{text:label}),el('small',{text:hint}))));
 steps.append(stepNodes[0],el('i',{'aria-hidden':'true'}),stepNodes[1],el('i',{'aria-hidden':'true'}),stepNodes[2]);

 const fileInput=el('input',{class:'information-file-input',type:'file',accept:imageTypes.join(','),multiple:true,'aria-label':'Малын зураг сонгох'});
 const upload=el('button',{class:'information-upload',type:'button'});
 const icon=el('span',{class:'information-upload-icon'},informationIcon(['M12 16V3','m7 8 5-5 5 5','M4 15v5h16v-5']));
 const uploadLabel=el('strong',{text:'Зургаа энд чирж оруулаарай'});
 const uploadAction=el('span',{},'эсвэл ',el('b',{text:'төхөөрөмжөөс сонгох'}));
 upload.append(icon,uploadLabel,uploadAction,el('small',{text:'JPG, PNG, WEBP · Нэг зураг 10 MB хүртэл'}));
 const photoList=el('div',{class:'information-photo-list'});
 const fileError=el('p',{class:'information-error',role:'alert',hidden:true});
 const photoCard=el('section',{class:'information-card information-photo-card'},
  el('div',{class:'information-section-heading'},el('span',{class:'information-section-number',text:'01'}),el('div',{},el('h2',{text:'Малын зураг'}),el('p',{text:'Сайн зураг мэдээллийг илүү ойлгомжтой болгоно.'})),el('span',{class:'information-count',text:'5 хүртэл зураг'})),
  fileInput,upload,photoList,fileError,
  el('p',{class:'information-tip'},informationIcon(['M12 11v5','M12 8v.1','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0']),el('span',{text:'Малын бие бүтэн, тод харагдсан бодит зураг оруулахыг зөвлөе.'})));

 const animal=el('select',{name:'type',required:true},el('option',{value:'',text:'Малын төрөл сонгох'}),animalTypes.map(type=>el('option',{value:type,text:type})));
 const weight=el('input',{name:'weight',type:'number',min:'0.1',step:'0.1',required:true,placeholder:'0.0'});
 const age=el('input',{name:'age',type:'number',min:'0',max:'50',step:'0.5',placeholder:'Жишээ: 2'});
 const sex=el('select',{name:'sex'},el('option',{value:'',text:'Хүйс сонгох'}),['Эр','Эм'].map(value=>el('option',{value,text:value})));
 const quantity=el('input',{name:'quantity',type:'number',min:'1',step:'1',value:'1'});
 const price=el('input',{name:'price',type:'text',required:true,maxlength:'50',placeholder:'Жишээ: 250000 эсвэл Тохиролцоно'});
 const pricePreview=el('span',{class:'information-price-preview',hidden:true});
 const typeField=labeledField('Малын төрөл',animal,{required:true});
 const weightField=labeledField('Амьдын жин',el('span',{class:'information-unit'},weight,el('span',{text:'кг'})),{required:true});
 const ageField=labeledField('Нас',el('span',{class:'information-unit'},age,el('span',{text:'нас'})));
 const sexField=labeledField('Хүйс',sex);
 const quantityField=labeledField('Тоо, толгой',el('span',{class:'information-unit'},quantity,el('span',{text:'толгой'})));
 const priceField=el('label',{class:'information-field'},'Үнэ ',el('em',{},'*'),el('span',{class:'information-optional',text:' / гараар оруулна'}),price,pricePreview);
 const note=el('textarea',{name:'description',maxlength:'500',rows:'3',placeholder:'Малын зүс, биеийн байдал болон бусад онцлогийг бичээрэй...'});
 const charCount=el('span',{class:'information-char-count',text:'0/500'});
 const noteField=labeledField('Нэмэлт тайлбар',note,{optional:true});
 noteField.append(charCount);
 const fields=el('div',{class:'information-fields'},typeField,weightField,ageField,sexField,quantityField,priceField);
 const detailsCard=el('section',{class:'information-card'},
  el('div',{class:'information-section-heading'},el('span',{class:'information-section-number',text:'02'}),el('div',{},el('h2',{text:'Үндсэн мэдээлэл'}),el('p',{text:'Малын мэдээллийг үнэн зөв, дэлгэрэнгүй оруулна уу.'}))),
  fields,noteField);
 const previewButton=el('button',{class:'information-primary',type:'submit'},informationIcon(['M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z','M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z']),el('span',{text:'Урьдчилан харах'}),informationIcon(['M4 12h16','m14 6 6 6-6 6']));
 const form=el('form',{class:'information-form'},photoCard,detailsCard,el('div',{class:'information-form-footer'},el('span',{},el('em',{},'*'),' Заавал бөглөх мэдээлэл'),previewButton));

 const summaryImage=el('img',{alt:'Малын урьдчилан харах зураг',hidden:true});
 const emptyImage=el('div',{class:'information-empty-image'},informationIcon(['M3 3h18v18H3z','m3 17 5-5 4 4 4-6 5 7','M8 8h.1']));
 const summaryType=el('strong',{text:'—'}),summaryWeight=el('strong',{text:'— кг'}),summaryQuantity=el('strong',{text:'—'}),summaryTitle=el('h3',{text:'Таны малын мэдээлэл'}),summaryPrice=el('strong',{text:'—'});
 const completionCount=el('strong',{text:'0/4'});
 const progressValue=el('span');
 const completionMessage=el('p',{text:'Зураг болон үндсэн мэдээллээ нэмээрэй.'});
 const summary=el('aside',{class:'information-summary'},
  el('div',{class:'information-summary-title'},el('span',{},informationIcon(['M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z','M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z']),el('span',{text:'Мэдээллийн хураангуй'})),el('span',{class:'information-live-dot','aria-label':'Шууд шинэчлэгдэнэ'})),
  el('div',{class:'information-summary-image'},summaryImage,emptyImage,el('span',{class:'information-image-badge',text:'УРЬДЧИЛАН ХАРАХ'})),
  el('div',{class:'information-summary-body'},el('span',{class:'information-category',text:'МАЛЫН МЭДЭЭЛЭЛ'}),summaryTitle,el('div',{class:'information-summary-stats'},el('div',{},el('span',{text:'Малын төрөл'}),summaryType),el('div',{},el('span',{text:'Амьдын жин'}),summaryWeight),el('div',{},el('span',{text:'Тоо, толгой'}),summaryQuantity)),el('div',{class:'information-summary-price'},el('span',{text:'Үнэ'}),summaryPrice)),
  el('div',{class:'information-completion'},el('div',{},el('span',{text:'Мэдээллийн бүрдэл'}),completionCount),el('div',{class:'information-progress','role':'progressbar','aria-valuemin':'0','aria-valuemax':'4','aria-valuenow':'0'},progressValue),completionMessage));
 const workspace=el('div',{class:'information-workspace'},form,summary);
 const modal=el('dialog',{class:'information-dialog','aria-labelledby':'information-dialog-title'});
 page.append(el('div',{class:'information-heading'},el('div',{class:'information-eyebrow'},el('span',{}),' МАЛЫН БҮРТГЭЛ'),title,description),steps,workspace,
  el('footer',{class:'information-footer'},el('span',{text:'© Малчин. Малчны дэргэд.'}),el('span',{text:'Монгол малын үнэ цэнийг хамтдаа.'})),modal);
 page.prepend(breadcrumb('Малын мэдээлэл'));
 target.append(page);

 function updateSummary(){
  const completed=[photos.length>0,!!details.type,!!details.weight,!!details.price.trim()].filter(Boolean).length;
  summaryTitle.textContent=details.type||'Таны малын мэдээлэл';
  summaryType.textContent=details.type||'—';
  summaryWeight.textContent=details.weight?`${details.weight} кг`:'— кг';
  summaryQuantity.textContent=details.quantity||'—';
  summaryPrice.textContent=formatPrice(details.price);
  completionCount.textContent=`${completed}/4`;
  progressValue.style.width=`${completed*25}%`;
  const progress=summary.querySelector('[role=progressbar]');
  progress.setAttribute('aria-valuenow',String(completed));
  completionMessage.textContent=completed===4?'Мэдээлэл урьдчилан харахад бэлэн боллоо.':'Зураг болон үндсэн мэдээллээ нэмээрэй.';
  const hasPhoto=photos.length>0;
  summaryImage.hidden=!hasPhoto;emptyImage.hidden=hasPhoto;
  if(hasPhoto){summaryImage.src=photos[0].url;summaryImage.alt=photos[0].name}
  uploadLabel.textContent=photos.length>=maxPhotos?'5 зураг сонгогдлоо':'Зургаа энд чирж оруулаарай';
  upload.disabled=photos.length>=maxPhotos;
  stepNodes[0].classList.toggle('is-complete',hasPhoto);
  stepNodes[0].classList.toggle('is-active',!hasPhoto);
  stepNodes[1].classList.toggle('is-active',hasPhoto);
  stepNodes[2].classList.toggle('is-active',completed===4);
 }
 function showFileError(message=''){fileError.textContent=message;fileError.hidden=!message}
 function renderPhotos(){
  photoList.replaceChildren(...photos.map((photo,index)=>{
   const image=el('img',{src:photo.url,alt:photo.name});
   const remove=el('button',{type:'button','data-photo-index':index,'aria-label':`${photo.name} зураг устгах`,text:'×'});
   return el('div',{class:'information-photo-thumb'},image,index===0?el('span',{text:'Үндсэн'}):null,remove);
  }));
 }
 function addPhotos(fileList){
  const files=Array.from(fileList||[]);
  if(!files.length)return;
  const valid=files.filter(file=>imageTypes.includes(file.type)&&file.size<=maxPhotoSize);
  const remaining=maxPhotos-photos.length;
  showFileError(valid.length!==files.length?'JPG, PNG эсвэл WEBP төрлийн, 10 MB-аас бага зураг сонгоно уу.':valid.length>remaining?'Хамгийн ихдээ 5 зураг оруулах боломжтой.':'');
  for(const file of valid.slice(0,remaining))photos.push({url:URL.createObjectURL(file),name:file.name});
  renderPhotos();
  updateSummary();
 }
 function dialogButton(text){
  return el('button',{class:'information-primary information-dialog-action',type:'button','data-dialog-close':'',text});
 }
 function openHelp(){
  modal.replaceChildren(el('button',{class:'information-dialog-close',type:'button','aria-label':'Хаах',text:'×'}),el('p',{class:'information-eyebrow',text:'ТУСЛАМЖ'}),el('h2',{id:'information-dialog-title',text:'Мэдээллээ хэрхэн оруулах вэ?'}),el('ol',{},...['Малынхаа 5 хүртэлх зургийг сонгоно уу.','Малын төрөл, жин болон бусад мэдээллийг бөглөнө үү.','«Урьдчилан харах» товчийг дараарай.'].map(text=>el('li',{text}))),el('p',{class:'information-demo-notice',text:'Энэ нь туршилтын хуудас. Мэдээлэл серверт хадгалагдахгүй бөгөөд хуудсыг шинэчлэхэд арилна.'}),dialogButton('Ойлголоо'));
  modal.showModal();
 }
 function openPreview(){
  const values=[['Малын төрөл',details.type],['Амьдын жин',details.weight&&`${details.weight} кг`],['Нас',details.age&&`${details.age} нас`],['Хүйс',details.sex],['Тоо, толгой',details.quantity],['Үнэ',formatPrice(details.price)]];
  const image=photos[0]?el('img',{src:photos[0].url,alt:photos[0].name}):null;
  const preview=el('div',{class:'information-dialog-details'},...values.map(([label,value])=>el('div',{},el('span',{text:label}),el('strong',{text:value||'—'}))));
  const gallery=photos.length>1?el('div',{class:'information-dialog-gallery'},...photos.slice(1).map(photo=>el('img',{src:photo.url,alt:photo.name}))):null;
  modal.replaceChildren(el('button',{class:'information-dialog-close',type:'button','aria-label':'Хаах',text:'×'}),image,el('p',{class:'information-eyebrow',text:'МАЛЫН МЭДЭЭЛЭЛ'}),el('h2',{id:'information-dialog-title',text:details.type||'Таны малын мэдээлэл'}),preview,details.description?el('p',{class:'information-dialog-description',text:details.description}):null,gallery,el('p',{class:'information-demo-notice',text:'Зөвхөн урьдчилан харах хувилбар. Мэдээлэл нийтлэгдээгүй, серверт хадгалагдаагүй.'}),dialogButton('Мэдээллээ засах'));
  modal.showModal();
 }
 const fieldsByName={type:animal,weight,age,sex,quantity,price,description:note};
 for(const [name,input] of Object.entries(fieldsByName))listen(input,'input',()=>{
  details[name]=input.value;
  updateSummary();
  if(name==='description')charCount.textContent=`${input.value.length}/500`;
  if(name==='price'){pricePreview.hidden=!input.value.trim();pricePreview.textContent=input.value.trim()?`Харагдах үнэ: ${formatPrice(input.value)}`:''}
 });
 listen(fileInput,'change',()=>{addPhotos(fileInput.files);fileInput.value=''});
 listen(photoList,'click',event=>{
  const button=event.target.closest('[data-photo-index]');
  if(!button)return;
  const [photo]=photos.splice(Number(button.dataset.photoIndex),1);
  if(photo)URL.revokeObjectURL(photo.url);
  renderPhotos();updateSummary();
 });
 listen(modal,'click',event=>{if(event.target.closest('[data-dialog-close],.information-dialog-close'))modal.close()});
 listen(upload,'click',()=>fileInput.click());
 listen(upload,'dragover',event=>{event.preventDefault();upload.classList.add('is-dragging')});
 listen(upload,'dragleave',()=>upload.classList.remove('is-dragging'));
 listen(upload,'drop',event=>{event.preventDefault();upload.classList.remove('is-dragging');addPhotos(event.dataTransfer.files)});
 listen(form,'submit',event=>{event.preventDefault();if(form.reportValidity())openPreview()});
 const helpButton=el('button',{class:'information-help',type:'button'},informationIcon(['M12 11v5','M12 8v.1','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0']),el('span',{text:'Тусламж'}));
 listen(helpButton,'click',openHelp);
 page.querySelector('.information-heading').append(helpButton);
 updateSummary();
 return {dispose(){controller.abort();if(modal.open)modal.close();photos.forEach(photo=>URL.revokeObjectURL(photo.url));page.remove()}};
}
