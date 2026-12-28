import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {portfolioId} from './portfolio-model.js';
import {verifyAssetOwner,assetPath} from './cv-asset-library.js';
export function createPortfolioMediaReader(context){
 const urls=new Map();return async id=>{if(!portfolioId(id))return '';await verifyAssetOwner(context);const cached=urls.get(id);if(cached&&cached.until>Date.now())return cached.url;const result=await context.client.storage.from('control-center-cv-files').createSignedUrl(assetPath(context.user,{id,account_id:context.user.id}),config.signedUrlSeconds);await verifyAssetOwner(context);if(result.error)throw Error(config.loadError);urls.set(id,{url:result.data.signedUrl,until:Date.now()+(config.signedUrlSeconds-config.signedUrlRenewBefore)*1000});return result.data.signedUrl;};
}
