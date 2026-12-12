import config from '../../../../data/control-center/cv.json' with {type:'json'};
import sources from '../../../../data/control-center/cv-preview.json' with {type:'json'};
import {exportLogo} from './shared/logo-asset.js';
import {openProfileMediaEditor,registerProfileMediaEditorTarget} from './shared/profile-media-editor.js';

export function bindCvBranding(host,{read,update,icon,channel,e}){
 host.innerHTML=config.branding.map(field=>`<section class="control-center-cv-branding" data-branding="${field.id}"><header class="control-center-contract-header"><h3>${e(field.label)}</h3><button type="button" class="control-center-inline-action" data-branding-choose aria-label="Edit ${e(field.label.toLowerCase())}">${icon('core/actions/edit/edit.svg')}<span>Edit</span></button></header><img alt="${e(field.imageLabel)}" hidden><p class="control-center-field-note">${e(field.notice)}</p><input type="file" accept="${e(field.accept)}" hidden><button type="button" class="control-center-inline-action" data-branding-remove aria-label="Remove ${e(field.label.toLowerCase())}" hidden>${icon('core/actions/delete/delete.svg')}<span>Remove</span></button><p role="status"></p></section>`).join('');
 const fill=()=>{for(const section of host.children){const id=section.dataset.branding;section.hidden=config.branding.find(field=>field.id===id).publicOnly===true&&channel()!=='public';const img=section.querySelector(':scope > img'),value=read()[id];img.hidden=section.querySelector('[data-branding-remove]').hidden=!value;if(value)img.src=value;else img.removeAttribute('src');}};
 for(const section of host.children){const input=section.querySelector('input'),button=section.querySelector('[data-branding-choose]'),status=section.querySelector('[role=status]'),id=section.dataset.branding;button.onclick=async()=>{
  if(id!=='headerData'){input.click();return;}
  const target=channel();
  registerProfileMediaEditorTarget('cv-header',{getTitle:()=> 'Edit header image',getCurrentImageUrl:()=>read(target).headerData||'',save:async({file})=>{await processImage(file,target);}});
  const current=read(target).headerData;
  const file=current?new File([await (await fetch(current)).blob()],'header.jpeg',{type:'image/jpeg'}):undefined;
  openProfileMediaEditor({kind:'cover',target:'cv-header',file});
 };section.querySelector('[data-branding-remove]').onclick=()=>{const value={...read()};delete value[id];update(value);fill();};
 async function processImage(file,target){section.dataset.cvLogoPending='true';button.disabled=true;status.textContent='';let url;
  try{if(file.size>sources.logo.maxBytes)throw Error('Choose a file up to 2 MB.');let blob=file;if(id==='logoData')blob=(await exportLogo(file,sources.logo)).display;else if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image.');url=URL.createObjectURL(blob);const image=new Image();image.src=url;await image.decode();if(Math.max(image.naturalWidth,image.naturalHeight)>sources.logo.maxDimension)throw Error('Use an image no larger than 8192 pixels per side.');let data='';for(const width of config.branding.find(field=>field.id===id).outputWidths){const scale=Math.min(1,width/image.naturalWidth),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);data=canvas.toDataURL(config.branding.find(field=>field.id===id).format,0.8);if(data.length<=50000)break;}if(data.length>50000)throw Error('This image is too detailed. Choose a simpler image.');update({...read(target),[id]:data},target);fill();}catch(error){status.textContent=error.message;throw error;}finally{if(url)URL.revokeObjectURL(url);button.disabled=false;delete section.dataset.cvLogoPending;input.value='';}}
 input.onchange=async()=>{const file=input.files?.[0];if(file)try{await processImage(file,channel());}catch{}};}
 fill();return fill;
}
