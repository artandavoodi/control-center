const version=typeof __CONTROL_ASSET_REVISION__==='undefined'?'local':__CONTROL_ASSET_REVISION__;
export function assetUrl(path){return path.startsWith('/')?path+(path.includes('?')?'&':'?')+'v='+version:path;}
export function monochromeIcon(path){
 if(!/^[a-z0-9_/-]+\.svg$/i.test(path)||path.includes('..'))throw Error('Choose a registered icon path.');
 return `<span class="control-center-operation-icon ui-icon-mask" data-ui-icon-mask style="--control-center-icon-source:url('${assetUrl('/registry/icons/public/assets/'+path)}')" aria-hidden="true"></span>`;
}
