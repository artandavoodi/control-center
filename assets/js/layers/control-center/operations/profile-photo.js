import editorMarkup from './shared/profile-media-editor.html.js';
import {registerProfileMediaEditorTarget,openProfileMediaEditor} from './shared/profile-media-editor.js';
import {updateAccountPhoto} from './account-menu.js';

export const profilePhotoMarkup=icon=>`<div class="control-center-profile-photo"><span data-photo-fallback>${icon('core/identity/profile/profile.svg')}</span><img data-profile-photo alt="Your profile photo" hidden><button type="button" class="control-center-photo-action profile-media-action profile-media-action--avatar" data-edit-photo aria-label="Change photo">${icon('core/media/camera/camera.svg')}</button><input type="file" accept="image/jpeg,image/png,image/webp" data-photo-input hidden></div>`;
export function bindProfilePhoto({content,client,user,isCurrent,status,readOnly=false}){
 const app=content.closest('.control-center-app');
 if(!app.querySelector('[data-profile-media-editor]')){const editor=document.createElement('div');editor.innerHTML=editorMarkup;app.append(editor.firstElementChild);}
 const show=url=>new Promise(resolve=>{if(!isCurrent()){resolve(false);return;}const image=content.querySelector('[data-profile-photo]');image.crossOrigin='anonymous';image.onload=()=>{if(isCurrent()){image.hidden=false;content.querySelector('[data-photo-fallback]').hidden=true;}resolve(isCurrent());};image.onerror=()=>resolve(false);image.src=url;});
 registerProfileMediaEditorTarget('control-center',{
  getCurrentImageUrl:()=>content.querySelector('[data-profile-photo]')?.getAttribute('src')||'',
  async save({file}){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152)throw Error('Choose an image up to 2 MB.');
   const identity=await client.auth.getUser();if(!isCurrent())return;if(identity.error||identity.data.user?.id!==user.id)throw Error('Your account changed.');
   const uploaded=await client.storage.from('control-center-photos').upload(user.id+'/photo',file,{upsert:true,contentType:file.type});if(!isCurrent())return;if(uploaded.error)throw Error('Upload failed');
   const signed=await client.storage.from('control-center-photos').createSignedUrl(user.id+'/photo',300);if(!isCurrent())return;if(signed.error)throw Error('Photo preview failed');
   show(signed.data.signedUrl);status.textContent='Photo updated.';updateAccountPhoto(content.closest('[data-control-center-root]'),signed.data.signedUrl);
  }
 });
 const ready=client.storage.from('control-center-photos').createSignedUrl(user.id+'/photo',300).then(async photo=>{
  if(photo.data?.signedUrl)await show(photo.data.signedUrl);
  else {const avatar=user.user_metadata?.avatar_url;if(typeof avatar==='string'&&/^https:\/\/[^/]+\.googleusercontent\.com\//.test(avatar))await show(avatar);}
 }).catch(()=>{});
 content.querySelector('[data-edit-photo]').hidden=readOnly;
 content.querySelector('[data-edit-photo]').onclick=()=>{if(!readOnly)openProfileMediaEditor({target:'control-center',kind:'avatar'});};
 content.querySelector('[data-photo-input]').onchange=event=>{
  const input=event.target,file=input.files?.[0];if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2097152){status.textContent='Choose a JPEG, PNG or WebP image up to 2 MB. Your photo is private to your account.';input.value='';return;}
  openProfileMediaEditor({target:'control-center',kind:'avatar',file});input.value='';
 };
 return ready;
}
