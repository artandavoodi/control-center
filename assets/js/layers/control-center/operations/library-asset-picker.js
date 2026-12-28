import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {verifyAssetOwner,mountPrivateAssetThumbnail} from './cv-asset-library.js';
import {showLoading} from './shared/loading-state.js';

export function chooseLibraryAsset({host,context,imagesOnly=false,selected=null}){
 return new Promise(resolve=>{
  const document=host.ownerDocument,dialog=document.createElement('dialog'),header=document.createElement('header'),title=document.createElement('h2'),close=document.createElement('button'),searchArea=document.createElement('div'),search=document.createElement('input'),list=document.createElement('div'),status=document.createElement('p');
  dialog.className='control-center-cv-logo-dialog';dialog.dataset.logoMode='library';dialog.setAttribute('aria-label',config.filePicker);title.textContent=config.filePicker;close.type='button';close.className='global-close-button';close.setAttribute('aria-label',config.closePicker);close.onclick=()=>dialog.close();header.append(title,close);searchArea.className='control-center-cv-logo-search';search.type='search';search.className='ui-field';search.setAttribute('aria-label',config.searchFiles);search.placeholder=config.searchFiles;searchArea.append(search);list.className='control-center-logo-library-list ui-radio-list';list.setAttribute('role','radiogroup');list.setAttribute('aria-label',config.filePicker);status.setAttribute('role','status');dialog.append(header,searchArea,list,status);host.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);
  let generation=0,timer,chosen=null,offset=0;
  dialog.addEventListener('close',()=>{generation++;clearTimeout(timer);dialog.remove();resolve(chosen);},{once:true});dialog.showModal();search.focus();
  async function load(append=false){
   const turn=++generation;if(!append)offset=0;const loading=append?null:showLoading(list,config.loading);status.textContent='';
   try{
    await verifyAssetOwner(context);let query=context.client.from('control_center_cv_library_inventory').select('id,account_id,filename,mime_type,asset_kind,byte_size').eq('account_id',context.user.id).in('asset_kind',imagesOnly?['photos']:['photos','documents']).in('mime_type',imagesOnly?['image/jpeg','image/png','image/webp']:['application/pdf','image/jpeg','image/png','image/webp']).order('created_at',{ascending:false}).order('id');const term=search.value.trim().replace(/[%_\\]/g,'');if(term)query=query.ilike('filename','%'+term+'%');const result=await query.range(offset,offset+config.pageSize-1);await verifyAssetOwner(context);if(result.error)throw Error(config.loadError);if(turn!==generation||!dialog.open)return;loading?.finish();
    for(const file of result.data||[]){const button=document.createElement('button'),content=document.createElement('span'),label=document.createElement('span'),indicator=document.createElement('span');button.type='button';button.className='ui-radio-list__item';button.setAttribute('role','radio');button.setAttribute('aria-checked',String(file.id===selected));content.className='ui-radio-list__content';label.className='ui-radio-list__label';label.textContent=file.filename;indicator.className='ui-radio-list__indicator';indicator.setAttribute('aria-hidden','true');if(file.asset_kind==='photos'){const thumbnail=document.createElement('span');thumbnail.className='control-center-cv-asset-thumbnail';content.append(thumbnail);mountPrivateAssetThumbnail(thumbnail,file,context);}content.append(label);button.append(content,indicator);button.onclick=()=>{chosen=file;dialog.close();};list.append(button);}
    const choices=[...list.querySelectorAll('[role=radio]')];for(const button of choices)button.tabIndex=button.getAttribute('aria-checked')==='true'?0:-1;if(!choices.some(button=>button.tabIndex===0)&&choices[0])choices[0].tabIndex=0;
    offset+=(result.data||[]).length;if(!offset)status.textContent=config.emptyFiles;
    if(result.data?.length===config.pageSize){const more=document.createElement('button');more.type='button';more.className='ui-button';more.textContent=config.moreFiles;more.onclick=()=>{more.remove();load(true);};list.append(more);}
   }catch(error){if(turn===generation&&dialog.open){loading?.finish();status.textContent=error.message;}}
  }
  list.onkeydown=event=>{const choices=[...list.querySelectorAll('[role=radio]')],index=choices.indexOf(document.activeElement),next=event.key==='ArrowDown'?Math.min(choices.length-1,index+1):event.key==='ArrowUp'?Math.max(0,index-1):event.key==='Home'?0:event.key==='End'?choices.length-1:null;if(next!==null){event.preventDefault();choices[next]?.focus();}};
  search.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close();}else if(event.key==='ArrowDown'){event.preventDefault();list.querySelector('[role=radio]')?.focus();}};
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>load(),config.searchDelay);};load();
 });
}
