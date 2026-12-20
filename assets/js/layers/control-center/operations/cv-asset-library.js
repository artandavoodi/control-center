import {safeLogoFile} from './cv-asset-codec.js';

export const cvFileBucket='control-center-cv-files';
const contexts=new WeakMap();
export function registerAssetLibrary(host,context){contexts.set(host,context);}
export function assetLibraryContext(element){return contexts.get(element.closest('.control-center-cv'));}
export async function verifyAssetOwner({client,user,isCurrent}){
 const result=await client.auth.getUser();
 if(!isCurrent()||result.error||result.data?.user?.id!==user.id)throw Error('Your account changed.');
}
export function assetPath(user,row){const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;if(!uuid.test(user.id)||!uuid.test(row.id)||row.account_id&&row.account_id!==user.id)throw Error('This asset does not belong to your account.');return user.id+'/'+row.id;}
export async function listLogoAssets(context,offset=0){
 await verifyAssetOwner(context);
 const result=await context.client.from('control_center_cv_files').select('id,account_id,filename,mime_type,asset_kind,byte_size').eq('account_id',context.user.id).in('asset_kind',['logos','icons']).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+49);
 if(result.error)throw Error('Your assets could not be loaded.');await verifyAssetOwner(context);return result.data||[];
}
export async function downloadLogoAsset(context,row){
 await verifyAssetOwner(context);
 const result=await context.client.storage.from(cvFileBucket).download(assetPath(context.user,row));
 if(result.error)throw Error('The asset could not be opened.');await verifyAssetOwner(context);
 const file=new File([result.data],row.filename,{type:row.mime_type});await safeLogoFile(file);return file;
}
export async function retainLogoAsset(context,file,kind='logos'){
 if(!context)throw Error('Open the profile library before adding a logo.');
 await safeLogoFile(file);await verifyAssetOwner(context);
 const {client,user}=context;
 const added=await client.from('control_center_cv_files').insert({account_id:user.id,filename:file.name.replace(/[\\/\u0000-\u001f]/g,'').slice(0,200)||'Logo',category:'document',asset_kind:kind,mime_type:file.type,byte_size:file.size}).select('id,account_id').single();
 if(added.error)throw Error('The original could not be saved to your library.');
 try{
  await verifyAssetOwner(context);
  const uploaded=await client.storage.from(cvFileBucket).upload(assetPath(user,added.data),file,{contentType:file.type,upsert:false});
  if(uploaded.error)throw Error('The original could not be uploaded.');await verifyAssetOwner(context);
  context.host.dispatchEvent(new CustomEvent('control-center:library-changed',{bubbles:true}));return added.data;
 }catch(error){await client.from('control_center_cv_files').delete().eq('id',added.data.id).eq('account_id',user.id);throw error;}
}
