import editorMarkup from './shared/profile-media-editor.html.js';
import {registerProfileMediaEditorTarget,openProfileMediaEditor} from './shared/profile-media-editor.js';
import {updateAccountPhoto} from './account-menu.js';
import {retainPhotoAsset,openPhotoLibrary,verifyAssetOwner} from './cv-asset-library.js';
import {showSaveConfirmation} from './shared/toast.js';

export const profilePhotoMarkup=icon=>`<div class="control-center-profile-photo"><span data-photo-fallback>${icon('core/identity/profile/profile.svg')}</span><img data-profile-photo alt="Your profile photo" hidden><button type="button" class="control-center-photo-action profile-media-action profile-media-action--avatar" data-edit-photo aria-label="Change photo">${icon('core/media/camera/camera.svg')}</button><input type="file" accept="image/jpeg,image/png,image/webp" data-photo-input hidden></div><button type="button" class="control-center-inline-action" data-photo-library>Choose library photo</button>`;
export function bindProfilePhoto({content,client,user,isCurrent,status,readOnly=false}){
 const app=content.closest('.control-center-app');
 const libraryContext={host:content,client,user,isCurrent};
 if(!app.querySelector('[data-profile-media-editor]')){const editor=document.createElement('div');editor.innerHTML=editorMarkup;app.append(editor.firstElementChild);}
 const show=url=>new Promise(resolve=>{if(!isCurrent()){resolve(false);return;}const image=content.querySelector('[data-profile-photo]');image.crossOrigin='anonymous';image.onload=()=>{if(isCurrent()){image.hidden=false;content.querySelector('[data-photo-fallback]').hidden=true;}resolve(isCurrent());};image.onerror=()=>resolve(false);image.src=url;});
 if(!readOnly)registerProfileMediaEditorTarget('control-center',{
  getCurrentImageUrl:()=>content.querySelector('[data-profile-photo]')?.getAttribute('src')||'',
  async save({file}){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152)throw Error('Choose an image up to 2 MB.');
   const identity=await client.auth.getUser();if(!isCurrent())return;if(identity.error||identity.data.user?.id!==user.id)throw Error('Your account changed.');
   await retainPhotoAsset(libraryContext,file);if(!isCurrent())return;
   const uploaded=await client.storage.from('control-center-photos').upload(user.id+'/photo',file,{upsert:true,contentType:file.type});if(!isCurrent())return;if(uploaded.error)throw Error('Upload failed');
   const signed=await client.storage.from('control-center-photos').createSignedUrl(user.id+'/photo',300);if(!isCurrent())return;if(signed.error)throw Error('Photo preview failed');
   show(signed.data.signedUrl);status.textContent='Photo updated.';updateAccountPhoto(content.closest('[data-control-center-root]'),signed.data.signedUrl);
  }
 });
 const ready=client.storage.from('control-center-photos').createSignedUrl(user.id+'/photo',300).then(async photo=>{
  if(photo.data?.signedUrl){await show(photo.data.signedUrl);if(!readOnly&&isCurrent()){const original=await client.storage.from('control-center-photos').download(user.id+'/photo');if(original.data)await retainPhotoAsset(libraryContext,new File([original.data],'Profile photo.'+(original.data.type==='image/png'?'png':original.data.type==='image/webp'?'webp':'jpeg'),{type:original.data.type}));}}
  else {const avatar=user.user_metadata?.avatar_url;if(typeof avatar==='string'&&/^https:\/\/[^/]+\.googleusercontent\.com\//.test(avatar))await show(avatar);}
 }).catch(error=>{if(isCurrent()){status.textContent=error.message;showSaveConfirmation(error.message,content.ownerDocument.body);}});
 content.querySelector('[data-edit-photo]').hidden=readOnly;
 const chooseSource=async()=>{
  if(readOnly)return;await ready;await verifyAssetOwner(libraryContext);const image=content.querySelector('[data-profile-photo]'),current=image&&!image.hidden&&image.naturalWidth;
  const crop=file=>openProfileMediaEditor({target:'control-center',kind:'avatar',file});
  openPhotoLibrary({host:content,context:libraryContext,onSelect:crop,onEditCurrent:current?async()=>{
   await verifyAssetOwner(libraryContext);const original=await client.storage.from('control-center-photos').download(user.id+'/photo');let blob=original.data;
   if(!blob){const response=await fetch(image.src,{credentials:'omit'});if(!response.ok)throw Error('Your current photo could not be opened.');blob=await response.blob();}
   await verifyAssetOwner(libraryContext);crop(new File([blob],'Current profile photo',{type:blob.type}));
  }:undefined,editCurrentLabel:'Crop current photo'});
 };
 const edit=()=>chooseSource().catch(error=>{status.textContent=error.message;showSaveConfirmation(error.message,content.ownerDocument.body);});
 content.querySelector('[data-edit-photo]').onclick=edit;
 const choose=content.querySelector('[data-photo-library]');choose.hidden=readOnly;choose.onclick=edit;
 if(!readOnly){const image=content.querySelector('[data-profile-photo]');image.setAttribute('role','button');image.setAttribute('aria-label','Edit current profile photo');image.tabIndex=0;image.onclick=edit;image.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();edit();}};}
 content.querySelector('[data-photo-input]').onchange=event=>{
  const input=event.target,file=input.files?.[0];if(readOnly||!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152){status.textContent='Choose a JPEG, PNG or WebP image up to 2 MB. Your photo is private to your account.';input.value='';return;}
  openProfileMediaEditor({target:'control-center',kind:'avatar',file});input.value='';
 };
 return ready;
}
