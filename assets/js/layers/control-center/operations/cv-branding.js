import config from '../../../../data/control-center/cv.json' with {type:'json'};
import sources from '../../../../data/control-center/cv-preview.json' with {type:'json'};
import {bindCvLogoSource} from './cv-logo.js';
import {sourceLogoData,safeLogoFile,blobData} from './cv-asset-codec.js';
import {assetLibraryContext,retainPhotoAsset,selectPhotoFromLibrary} from './cv-asset-library.js';
import {openProfileMediaEditor,registerProfileMediaEditorTarget} from './shared/profile-media-editor.js';

export function bindCvBranding(host,{read,update,icon,channel,e}){
 const logoChoosers=new WeakMap();
 host.innerHTML=config.branding.map(field=>`<section class="control-center-cv-branding" data-branding="${field.id}"><header class="control-center-contract-header"><h3>${e(field.label)}</h3><button type="button" class="control-center-inline-action" data-branding-choose aria-label="Edit ${e(field.label.toLowerCase())}">${icon('core/actions/edit/edit.svg')}<span>Edit</span></button></header><img alt="${e(field.imageLabel)}" hidden><p class="control-center-field-note">${e(field.notice)}</p>${field.id==='logoData'?`<input type="file" accept="${e(field.accept)}" hidden>`:''}<button type="button" class="control-center-inline-action" data-branding-remove aria-label="Remove ${e(field.label.toLowerCase())}" hidden>${icon('core/actions/delete/delete.svg')}<span>Remove</span></button><p role="status"></p></section>`).join('');
 const fill=()=>{for(const section of host.children){const id=section.dataset.branding;section.hidden=config.branding.find(field=>field.id===id).publicOnly===true&&channel()!=='public';const img=section.querySelector(':scope > img'),value=read()[id];img.hidden=section.querySelector('[data-branding-remove]').hidden=!value;if(value)img.src=value;else img.removeAttribute('src');section.renderRoles?.();}};
 for(const section of host.children){const input=section.querySelector('input'),button=section.querySelector('[data-branding-choose]'),status=section.querySelector('[role=status]'),id=section.dataset.branding;button.onclick=async()=>{
  if(id!=='headerData'){input.click();return;}
  const target=channel(),context=assetLibraryContext(section);
  registerProfileMediaEditorTarget('cv-header',{
   getTitle:()=> 'Edit header image',getCurrentImageUrl:()=>read(target).headerData||'',
   getCurrentFile:async()=>{const current=read(target).headerData;if(!current)return null;const blob=await(await fetch(current)).blob();return new File([blob],'Current header.jpeg',{type:blob.type});},
   chooseSource:()=>selectPhotoFromLibrary({host:section,context}),
   remove:async()=>{const value={...read(target)};delete value.headerData;update(value,target);fill();},
   save:async({file})=>processImage(file,target)
  });
  openProfileMediaEditor({kind:'cover',target:'cv-header'});
 };section.querySelector('[data-branding-remove]').onclick=()=>{const value={...read()};if(id==='logoData'){value.brandLogos={...value.brandLogos};delete value.brandLogos[value.brandLogoRole||'wordmark'];}delete value[id];update(value);fill();};
 if(id==='headerData'){const image=section.querySelector(':scope > img');image.setAttribute('role','button');image.setAttribute('aria-label','Edit current header image');image.tabIndex=0;image.onclick=()=>button.click();image.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();button.click();}};}
 if(id==='logoData'){
  section.dataset.logoEditingRole=read().brandLogoRole||'wordmark';let editingChannel=channel();
  const previews=document.createElement('div');previews.className='control-center-action-row control-center-brand-logo-roles';section.querySelector(':scope > img').after(previews);button.innerHTML=icon(config.icons.logo)+'<span>Logo</span>';button.setAttribute('aria-label','Logo');
  const assets=()=>{const value=read();return {...(!value.brandLogos&&value.logoData?{[value.brandLogoRole||'wordmark']:value.logoData}:{}),...value.brandLogos};};
  const selectRole=role=>{const value={...read(),brandLogos:assets(),brandLogoRole:role};if(value.brandLogos[role])value.logoData=value.brandLogos[role];else delete value.logoData;update(value);fill();};
  const chooser=bindCvLogoSource({field:section,choose:button,input,entry:section,icon,captureSelection:channel,onSelectFile:(file,selection)=>processImage(file,selection.context,selection),roleState:{read:assets,active:()=>section.dataset.logoEditingRole,select:role=>{section.dataset.logoEditingRole=role;},assign:(from,to)=>{const value={...read(),brandLogos:assets()};value.brandLogos[to]=value.brandLogos[from];delete value.brandLogos[from];if(value.brandLogoRole===from)value.brandLogoRole=to;section.dataset.logoEditingRole=to;update(value);fill();},remove:role=>{const value={...read(),brandLogos:assets()};delete value.brandLogos[role];if(value.brandLogoRole===role)delete value.logoData;section.dataset.logoEditingRole=Object.keys(value.brandLogos)[0]||'wordmark';update(value);fill();}}});
  logoChoosers.set(section,chooser);
  section.renderRoles=()=>{if(editingChannel!==channel()){editingChannel=channel();section.dataset.logoEditingRole=read().brandLogoRole||'wordmark';}chooser.refresh();previews.replaceChildren();for(const role of config.logoRoles){const source=assets()[role.id];if(!source)continue;const tile=document.createElement('button'),image=document.createElement('img');tile.type='button';tile.className='control-center-inline-action ui-hover-tooltip';tile.dataset.label=role.label;tile.dataset.tooltipPosition='top';tile.setAttribute('aria-label','Edit '+role.label.toLowerCase());image.src=source;image.alt='';tile.append(image);tile.onclick=()=>{section.dataset.logoEditingRole=role.id;selectRole(role.id);chooser.open();};previews.append(tile);}};
 }
 async function processImage(file,target,selection={}){const logoRole=selection.role||section.dataset.logoEditingRole||read(target).brandLogoRole||'wordmark';section.dataset.cvLogoPending='true';button.disabled=true;logoChoosers.get(section)?.setBusy(true);status.textContent='';let url;
  try{
   if(file.size>sources.logo.maxBytes)throw Error('Choose a file up to 2 MB.');let blob=file;
   if(id==='logoData')blob=await safeLogoFile(file,{existing:selection.existing});else if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image.');
   url=URL.createObjectURL(blob);const image=new Image();image.src=url;await image.decode();
   if(Math.max(image.naturalWidth,image.naturalHeight)>sources.logo.maxDimension)throw Error('Use an image no larger than 8192 pixels per side.');let data='';
   if(id==='logoData')data=await sourceLogoData(file,{existing:selection.existing});
   else {
    if(file.type==='image/jpeg'){const original=await blobData(file);if(original.length<=50000)data=original;}
    if(!data)for(const width of config.branding.find(field=>field.id===id).outputWidths){const scale=Math.min(1,width/image.naturalWidth),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);data=canvas.toDataURL(config.branding.find(field=>field.id===id).format,0.8);if(data.length<=50000)break;}
   }
   if(id!=='logoData'&&data.length>50000)throw Error('This image is too detailed. Choose a simpler image.');const value={...read(target),[id]:data};
   if(id==='logoData'){const previousRole=read(target).brandLogoRole||'wordmark';value.brandLogos={...(!value.brandLogos&&read(target).logoData?{[previousRole]:read(target).logoData}:{}),...value.brandLogos,[logoRole]:data};value.brandLogoRole=read(target).logoData?previousRole:logoRole;}
   if(id==='headerData'){const blob=await (await fetch(data)).blob();await retainPhotoAsset(assetLibraryContext(section),new File([blob],'Header image.jpeg',{type:'image/jpeg'}));}
   update(value,target);fill();
  }catch(error){status.textContent=error.message;logoChoosers.get(section)?.setError(error.message);throw error;}finally{if(url)URL.revokeObjectURL(url);button.disabled=false;delete section.dataset.cvLogoPending;if(input)input.value='';logoChoosers.get(section)?.setBusy(false);}}
 }
 fill();return fill;
}
