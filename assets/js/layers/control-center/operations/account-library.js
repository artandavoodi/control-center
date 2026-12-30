import {bindCvLibrary} from './cv-library.js';
import {assetLibraryContext,synchronizeProfileAssets,retainPhotoAsset,verifyAssetOwner} from './cv-asset-library.js';
import {publicProfileLink} from './profile-link.js';

export async function mountAccountLibrary({content,client,user,e,icon,isCurrent}){
 const [saved,identity]=await Promise.all([
  client.from('control_center_cvs').select('content,published_content,share_token,published_at').eq('account_id',user.id).maybeSingle(),
  client.from('control_center_profiles').select('first_name,last_name,phone').eq('account_id',user.id).maybeSingle()
 ]);
 if(!isCurrent())return;
 if(saved.error||identity.error)throw Error('Your Library could not be loaded.');
 content.innerHTML='<section class="control-center-cv control-center-profile" data-account-library><div data-cv-library></div></section>';
 const host=content.firstElementChild,profile=saved.data?.content||{},details=identity.data||{};
 let photo;
 async function accountPhoto(){
  await verifyAssetOwner(context);
  if(photo!==undefined)return photo;
  const result=await client.storage.from('control-center-photos').download(user.id+'/photo');
  await verifyAssetOwner(context);
  if(result.error){if(String(result.error.statusCode||result.error.status)==='404'||/not found/i.test(result.error.message||'')){photo=null;return null;}throw Error('Your account photo could not be checked. Try Refresh.');}
  photo=result.data||null;return photo;
 }
 async function synchronize(){
  const original=await accountPhoto();
  if(original)await retainPhotoAsset(context,new File([original],'Profile photo.'+(original.type==='image/png'?'png':original.type==='image/webp'?'webp':'jpeg'),{type:original.type}));
  await synchronizeProfileAssets(context,profile,{portrait:!original});
 }
 const refresh=bindCvLibrary({host:host.firstElementChild,client,user,e,icon,isCurrent,synchronize,documentDefaults:()=>({sender:[details.first_name,details.last_name].filter(Boolean).join(' '),signerName:[details.first_name,details.last_name].filter(Boolean).join(' '),contactEmail:user.email||'',contactPhone:details.phone||'',...(saved.data?.published_at&&saved.data?.published_content?{profileUrl:publicProfileLink(saved.data.share_token,[saved.data.published_content.first_name,saved.data.published_content.last_name].filter(Boolean).join(' ')||saved.data.published_content.display_name)||''}:{})})});
 const context=assetLibraryContext(host);
 context.readProfile=()=>profile;context.readProfiles=async()=>{await verifyAssetOwner(context);const latest=await client.from('control_center_cvs').select('content,published_content').eq('account_id',user.id).maybeSingle();if(latest.error)throw Error('Your saved profiles could not be checked. Try again.');await verifyAssetOwner(context);return [latest.data?.content,latest.data?.published_content];};context.readAccountPhoto=accountPhoto;
 context.readPortfolioFileUsage=async target=>{const result=await client.rpc('control_center_portfolio_file_in_use',{target});if(result.error)throw Error('Project file use could not be checked. Try again.');return result.data===true;};
 await refresh();
}
