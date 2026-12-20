import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {assetUrl} from './assets.js';
import {safeLogoFile} from './cv-asset-codec.js';

export function registeredBrandAssets(){return config.library.brandAssets.filter(asset=>asset.available);}
export async function brandAssetFile(asset){
 const registered=registeredBrandAssets().find(item=>item.id===asset.id);
 if(!registered)throw Error('This artwork is awaiting a supplied vector.');
 const response=await fetch(assetUrl('/registry/icons/public/assets/'+registered.path),{credentials:'same-origin'});
 if(!response.ok)throw Error('The registered artwork could not be loaded.');
 const text=await response.text();if(/data-artwork-status=["']pending/.test(text))throw Error('This artwork is awaiting a supplied vector.');
 const file=new File([text],registered.label+'.svg',{type:'image/svg+xml'});await safeLogoFile(file);return file;
}
