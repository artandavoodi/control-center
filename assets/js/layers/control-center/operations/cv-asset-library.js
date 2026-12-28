import {safeLogoFile} from './cv-asset-codec.js';
import {logoSvg} from './shared/logo-asset.js';
import {showSaveConfirmation} from './shared/toast.js';
import {showLoading} from './shared/loading-state.js';

export const cvFileBucket='control-center-cv-files';
const contexts=new WeakMap();
const retaining=new WeakMap();
const thumbnailViews=new WeakMap();
export function mountPrivateAssetThumbnail(target,row,context){
 const document=target.ownerDocument,window=document.defaultView;let view=thumbnailViews.get(document);
 if(!view){
  const entries=new Map();
  const cleanup=()=>{for(const [node,state]of entries)if(!node.isConnected){state.cancelled=true;if(state.url)URL.revokeObjectURL(state.url);view.visible?.unobserve(node);entries.delete(node);}if(!entries.size)view.removed.disconnect();};
  view={entries,removed:new window.MutationObserver(cleanup)};
  view.visible=new window.IntersectionObserver(changes=>{for(const change of changes)if(change.isIntersecting){view.visible.unobserve(change.target);view.entries.get(change.target)?.load();}});
  thumbnailViews.set(document,view);
 }
 const state={cancelled:false,url:null,load:async()=>{
  const loading=showLoading(target,'Loading preview');
  try{
   const file=row.asset_kind==='photos'?await downloadPhotoAsset(context,row):await downloadLogoAsset(context,row),blob=file.type==='image/svg+xml'?await safeLogoFile(file,{existing:true}):file;
   if(state.cancelled||!target.isConnected)return;
   const image=document.createElement('img');image.alt='';state.url=URL.createObjectURL(blob);image.src=state.url;await image.decode();
   if(!state.cancelled&&target.isConnected){loading.finish(image);target.dataset.thumbnailState='ready';}
  }catch{if(!state.cancelled&&target.isConnected){loading.finish();target.dataset.thumbnailState='error';}}
 }};
 target.dataset.assetKind=row.asset_kind;target.dataset.thumbnailState='loading';view.entries.set(target,state);view.removed.observe(document.body,{childList:true,subtree:true});view.visible.observe(target);
}
export const logoAssetKind=role=>['icon','favicon'].includes(role)?'icons':'logos';
export function registerAssetLibrary(host,context){contexts.set(host,context);}
export function assetLibraryContext(element){return contexts.get(element.closest('.control-center-cv'));}
export async function verifyAssetOwner({client,user,isCurrent}){
 const result=await client.auth.getUser();
 if(!isCurrent()||result.error||result.data?.user?.id!==user.id)throw Error('Your account changed.');
}
export function assetPath(user,row){const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;if(!uuid.test(user.id)||!uuid.test(row.id)||row.account_id&&row.account_id!==user.id)throw Error('This asset does not belong to your account.');return user.id+'/'+row.id;}
export async function listLogoAssets(context,offset=0){
 await context.synchronize?.();
 await verifyAssetOwner(context);
 const result=await context.client.from('control_center_cv_files').select('id,account_id,filename,mime_type,asset_kind,byte_size').eq('account_id',context.user.id).in('asset_kind',['logos','icons']).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+49);
 if(result.error)throw Error('Your assets could not be loaded.');await verifyAssetOwner(context);return result.data||[];
}
export async function downloadLogoAsset(context,row){
 await verifyAssetOwner(context);
 const result=await context.client.storage.from(cvFileBucket).download(assetPath(context.user,row));
 if(result.error)throw Error('The asset could not be opened.');await verifyAssetOwner(context);
 const file=new File([result.data],row.filename,{type:row.mime_type});await safeLogoFile(file,{existing:true});return file;
}
export async function validatePhotoAsset(file){
 if(!file?.size||file.size>10485760)throw Error('Choose a photo up to 10 MB.');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer()),text=new TextDecoder('ascii').decode(bytes);
 const valid=file.type==='image/png'?[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n):file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:file.type==='image/webp'?text.startsWith('RIFF')&&text.slice(8)==='WEBP':false;
 if(!valid)throw Error('Choose a PNG, JPEG or WebP photo.');
 const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();if(!image.naturalWidth||!image.naturalHeight||Math.max(image.naturalWidth,image.naturalHeight)>8192)throw Error('Choose a photo no larger than 8192 pixels per side.');}finally{URL.revokeObjectURL(url);}
}
export async function assetContentHash(file){
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
const artworkHash=async file=>assetContentHash(file.type==='image/svg+xml'?logoSvg(await file.text()):file);
const retentionKind=kind=>['icons','logos'].includes(kind)?'artwork':kind;
const missingOriginal=error=>String(error?.statusCode??error?.status)==='404'||String(error?.statusCode??error?.status)==='400'&&error?.code==='NoSuchKey';
async function findRetained(context,file,kind,hash,{existing=false}={}){
 const {client,user}=context;
 const columns='id,account_id,filename,description,mime_type,byte_size,asset_kind,revision,content_sha256';
 let found=await client.from('control_center_cv_files').select(columns).eq('account_id',user.id).eq('asset_kind',kind).eq('content_sha256',hash).maybeSingle();
 if(!found.error&&!found.data&&retentionKind(kind)==='artwork')found=await client.from('control_center_cv_files').select(columns).eq('account_id',user.id).eq('asset_kind',kind==='icons'?'logos':'icons').eq('content_sha256',hash).maybeSingle();
 if(found.error)throw Error(['PGRST204','42703'].includes(found.error.code)?'The private library needs an update before this file can be added.':'The library could not check this asset. Try Refresh.');
 if(found.data){
  if(file.type!=='image/svg+xml')return found.data;
  const object=await client.storage.from(cvFileBucket).download(assetPath(user,found.data));
  if(object.error){
   await verifyAssetOwner(context);
   if(!missingOriginal(object.error))throw Error('The saved original could not be checked. Try Refresh.');
   // Restore only the exact validated original, without replacing an object or its record.
   if(found.data.byte_size!==file.size||found.data.mime_type!==file.type||retentionKind(found.data.asset_kind)!==retentionKind(kind))throw Error('The saved asset metadata does not match this original. Refresh and try again.');
   const uploaded=await client.storage.from(cvFileBucket).upload(assetPath(user,found.data),file,{contentType:file.type,upsert:false});
   await verifyAssetOwner(context);
   if(uploaded.error){
    // Another session may have restored this object while the upload was in flight.
    const restored=await client.storage.from(cvFileBucket).download(assetPath(user,found.data));await verifyAssetOwner(context);
    if(restored.error||await assetContentHash(restored.data)!==hash)throw Error('The missing original could not be restored. Refresh and try again.');
   }
   context.host.dispatchEvent(new CustomEvent('control-center:library-changed',{bubbles:true}));
   return found.data;
  }
  const rawHash=await assetContentHash(object.data);if(rawHash===hash)return found.data;
  // Repair identities written by the earlier canonical-SVG hashing codec, never its original bytes.
  await reconcile(found.data,found.data.asset_kind,rawHash);
 }
 const equivalent=existing&&file.type==='image/svg+xml'?await artworkHash(file):null;
 for(let offset=0;;offset+=100){
  const legacy=await client.from('control_center_cv_files').select(columns).eq('account_id',user.id).in('asset_kind',['photos','icons','logos']).eq('mime_type',file.type).order('id').range(offset,offset+99);
  if(legacy.error)throw Error('Existing library assets could not be checked.');
  for(const row of legacy.data||[]){
   const sameKind=retentionKind(row.asset_kind)===retentionKind(kind);
   if(row.content_sha256&&!(equivalent&&sameKind))continue;
   await verifyAssetOwner(context);const object=await client.storage.from(cvFileBucket).download(assetPath(user,row));
   if(object.error){await verifyAssetOwner(context);if(missingOriginal(object.error))continue;throw Error('An existing original could not be checked. Try Refresh.');}
   const original=new File([object.data],row.filename,{type:row.mime_type}),rawHash=await assetContentHash(original);
   if(rawHash!==hash&&!(equivalent&&sameKind&&await artworkHash(original)===equivalent))continue;
   return reconcile(row,sameKind?row.asset_kind:kind,rawHash);
  }
  if(legacy.data?.length!==100)return null;
 }
 async function reconcile(row,targetKind,rawHash){
  if(row.content_sha256===rawHash&&row.asset_kind===targetKind)return row;
  const result=await client.rpc('control_center_reconcile_cv_asset',{target:row.id,new_kind:targetKind,content_hash:rawHash,expected_revision:row.revision||1});if(result.error)throw Error('Asset classification could not be updated. Try Refresh.');
  return {...row,id:result.data,asset_kind:targetKind,content_sha256:rawHash,revision:(row.revision||1)+1};
 }
}
export async function retainPrivateAsset(context,file,kind,{existing=false}={}){
 if(!context)throw Error('Open the profile library before adding a logo.');
 if(kind==='photos')await validatePhotoAsset(file);else await safeLogoFile(file,{existing});
 await verifyAssetOwner(context);const hash=await assetContentHash(file),key=context.user.id+':'+retentionKind(kind)+':'+hash;
 let pending=retaining.get(context.client);if(!pending)retaining.set(context.client,pending=new Map());
 if(pending.has(key))return pending.get(key);
 const operation=retain();pending.set(key,operation);try{return await operation;}finally{pending.delete(key);}
 async function retain(){
 const {client,user}=context;
  const retained=await findRetained(context,file,kind,hash,{existing});await verifyAssetOwner(context);if(retained){
   const filename=file.name.replace(/[\\/\u0000-\u001f]/g,'').slice(0,200)||'Asset';
   if(!existing&&retained.filename!==filename){const renamed=await client.rpc('control_center_update_cv_file',{target:retained.id,new_filename:filename,new_description:retained.description||'',expected_revision:retained.revision||1});if(renamed.error)throw Error('The original is retained, but its file name could not be updated. Try Refresh.');retained.filename=filename;retained.revision=renamed.data;}
   return retained;
  }
 const added=await client.from('control_center_cv_files').insert({account_id:user.id,filename:file.name.replace(/[\\/\u0000-\u001f]/g,'').slice(0,200)||'Asset',category:'document',asset_kind:kind,mime_type:file.type,byte_size:file.size,content_sha256:hash}).select('id,account_id').single();
 if(added.error?.code==='23505'){const winner=await findRetained(context,file,kind,hash,{existing});if(winner)return winner;}
 if(added.error)throw Error('The library record could not be saved'+(added.error.code?' ('+added.error.code+')':'')+'. Please reload and try again.');
 try{
  await verifyAssetOwner(context);
  const uploaded=await client.storage.from(cvFileBucket).upload(assetPath(user,added.data),file,{contentType:file.type,upsert:false});
  if(uploaded.error)throw Error('Private storage could not save the original'+(uploaded.error.statusCode?' ('+uploaded.error.statusCode+')':'')+'. Please try again.');await verifyAssetOwner(context);
  context.host.dispatchEvent(new CustomEvent('control-center:library-changed',{bubbles:true}));return added.data;
 }catch(error){await client.storage.from(cvFileBucket).remove([assetPath(user,added.data)]);await client.from('control_center_cv_files').delete().eq('id',added.data.id).eq('account_id',user.id);throw error;}
 }
}
export const retainLogoAsset=(context,file,kind='logos')=>retainPrivateAsset(context,file,kind);
export const retainPhotoAsset=(context,file)=>retainPrivateAsset(context,file,'photos');
export function profileAssetSources(profile,{portrait=true}={}){
 const sources=new Map(),add=(data,kind,name)=>{if(typeof data!=='string'||!/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(data))return;sources.set(kind+':'+data,{data,kind,name});};
 for(const [channel,p]of Object.entries({pdf:profile.presentation,public:profile.publicPresentation}))if(p){
  if(portrait)add(p.photoData,'photos',channel+' saved profile photo');add(p.headerData,'photos',channel+' saved header');
  for(const [role,data]of Object.entries(p.brandLogos||{}))add(data,logoAssetKind(role),'Profile '+role);
  if(p.logoData&&!Object.values(p.brandLogos||{}).includes(p.logoData))add(p.logoData,logoAssetKind(p.brandLogoRole||'wordmark'),'Profile logo');
 }
 for(const section of ['experience','education','skills','certifications','languages','projects','links'])for(const row of profile[section]||[]){
  for(const [role,data]of Object.entries(row.logos||{}))add(data,logoAssetKind(role),(row.organization||row.title||row.label||section)+' '+role);
  if(row.logo&&!Object.values(row.logos||{}).includes(row.logo))add(row.logo,'icons',(row.title||row.label||section)+' icon');
  add(row.link_logo,'icons',(row.title||section)+' website icon');
 }
 return [...sources.values()];
}
function embeddedAssetFile(data,name='Saved asset'){
 const mime=data.slice(5,data.indexOf(';')),bytes=Uint8Array.from(atob(data.split(',')[1]),character=>character.charCodeAt(0)),extension=mime==='image/svg+xml'?'svg':mime==='image/jpeg'?'jpeg':mime.split('/')[1];
 return new File([bytes],name+'.'+extension,{type:mime});
}
export async function synchronizeProfileAssets(context,profile,options){
 const errors=[];for(const {data,kind,name}of profileAssetSources(profile,options)){
  try{
  await verifyAssetOwner(context);await retainPrivateAsset(context,embeddedAssetFile(data,name),kind,{existing:true});
  }catch(error){await verifyAssetOwner(context);errors.push(name+': '+error.message);}
 }
 if(errors.length)throw Error('Some saved assets could not be retained. '+errors[0]);
}
export async function profileAssetInUse(context,row){
 if(row.asset_kind==='documents')return false;
 await verifyAssetOwner(context);if(!context.readProfile&&!context.readProfiles)throw Error('Your profile could not be checked. Refresh before deleting this asset.');
 const object=await context.client.storage.from(cvFileBucket).download(assetPath(context.user,row));if(object.error)throw Error('The original could not be checked. Try Refresh.');
 const file=new File([object.data],row.filename,{type:row.mime_type}),identity=await artworkHash(file);
 const profiles=context.readProfiles?await context.readProfiles():[await context.readProfile()];
 let used=false;
 for(const profile of profiles.filter(Boolean))for(const {data}of profileAssetSources(profile)){const source=embeddedAssetFile(data);if(source.type===file.type&&await artworkHash(source)===identity)used=true;}
 const photo=await context.readAccountPhoto?.();if(photo&&photo.type===file.type&&await artworkHash(photo)===identity)return true;
 await verifyAssetOwner(context);if(!used)return false;
 // Keep a deterministic original so two sessions cannot both remove the last copy.
 const kinds=retentionKind(row.asset_kind)==='artwork'?['icons','logos']:[row.asset_kind];
 for(let offset=0;;offset+=100){
  const found=await context.client.from('control_center_cv_files').select('id,account_id,filename,mime_type,asset_kind').eq('account_id',context.user.id).eq('mime_type',file.type).in('asset_kind',kinds).order('id').range(offset,offset+99);
  if(found.error)throw Error('Equivalent originals could not be checked. Try again.');
  for(const candidate of found.data||[]){
   if(candidate.id>=row.id)continue;
   const original=await context.client.storage.from(cvFileBucket).download(assetPath(context.user,candidate));await verifyAssetOwner(context);
   if(original.error){if(missingOriginal(original.error))continue;throw Error('The retained original could not be checked. Try again.');}
   if(await artworkHash(new File([original.data],candidate.filename,{type:candidate.mime_type}))===identity)return false;
  }
  if(found.data?.length!==100)return true;
 }
}
export async function listPhotoAssets(context,offset=0){await context.synchronize?.();await verifyAssetOwner(context);const result=await context.client.from('control_center_cv_files').select('id,account_id,filename,mime_type,byte_size').eq('account_id',context.user.id).eq('asset_kind','photos').order('created_at',{ascending:false}).order('id').range(offset,offset+49);if(result.error)throw Error('Photos could not be loaded.');await verifyAssetOwner(context);return result.data||[];}
export async function downloadPhotoAsset(context,row){await verifyAssetOwner(context);const result=await context.client.storage.from(cvFileBucket).download(assetPath(context.user,row));if(result.error)throw Error('The photo could not be opened.');await verifyAssetOwner(context);const file=new File([result.data],row.filename,{type:row.mime_type});await validatePhotoAsset(file);return file;}
export function selectPhotoFromLibrary({host,context}){
 return new Promise(resolve=>openPhotoLibrary({host,context,onSelect:file=>resolve(file),onCancel:()=>resolve(null)}));
}
export function openPhotoLibrary({host,context,onSelect,onCancel}){
 const document=host.ownerDocument,dialog=document.createElement('dialog');dialog.className='control-center-cv-logo-dialog';dialog.setAttribute('aria-label','Choose library photo');
 const header=document.createElement('header'),title=document.createElement('h2'),close=document.createElement('button'),list=document.createElement('div'),status=document.createElement('p');header.className='control-center-dialog-header';list.className='control-center-document-menu';title.textContent='Photos';close.type='button';close.className='global-close-button';close.setAttribute('aria-label','Close photo library');close.onclick=()=>dialog.close();header.append(title,close);status.setAttribute('role','status');dialog.append(header,list,status);
 let selected=false;
 const choose=async action=>{try{await verifyAssetOwner(context);selected=true;dialog.close();await action();}catch(error){showSaveConfirmation(error.message,host.closest('dialog[open]')||document.body);}};
 host.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);dialog.addEventListener('close',()=>{dialog.remove();if(!selected)onCancel?.();},{once:true});dialog.showModal();let offset=0;
 async function load(){const loading=showLoading(list,'Loading photos');try{const rows=await listPhotoAssets(context,offset);if(!dialog.isConnected)return;loading.finish();if(!rows.length&&!offset)status.textContent='No photos yet. Add a photo in Library.';offset+=rows.length;for(const row of rows){const button=document.createElement('button');button.type='button';button.className='control-center-inline-action';button.textContent=row.filename;button.onclick=async()=>{button.disabled=true;const opening=showLoading(list,'Opening photo');try{const file=await downloadPhotoAsset(context,row);if(!dialog.isConnected)return;await choose(()=>onSelect(file));}catch(error){if(dialog.isConnected){opening.finish();status.textContent=error.message;}}finally{button.disabled=false;}};list.append(button);const thumbnail=document.createElement('span');thumbnail.className='control-center-cv-asset-thumbnail';button.prepend(thumbnail);mountPrivateAssetThumbnail(thumbnail,{...row,asset_kind:'photos'},context);}if(rows.length===50){const more=document.createElement('button');more.type='button';more.className='control-center-inline-action';more.textContent='Load more';more.onclick=()=>{more.remove();load();};list.append(more);}}catch(error){if(dialog.isConnected){loading.finish();status.textContent=error.message;}}}
 load();return dialog;
}
