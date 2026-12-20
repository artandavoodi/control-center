import {logoSvg,exportLogo} from './shared/logo-asset.js';
import sources from '../../../../data/control-center/cv-preview.json' with {type:'json'};

export const logoDataLimit=131072;
const checked=new Map();
export function readLogoData(value){
 if(typeof value!=='string'||value.length>logoDataLimit)return '';
 if(!/^data:image\/(?:png|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return '';
 if(value.startsWith('data:image/svg+xml;')){
  if(checked.has(value))return checked.get(value);
  let valid='';try{const text=svgText(value);if(typeof DOMParser!=='undefined'&&!/xml:base/i.test(text)){logoSvg(text);valid=value;}}catch{}
  checked.set(value,valid);if(checked.size>32)checked.delete(checked.keys().next().value);return valid;
 }
 return value;
}
export function blobData(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('The asset could not be read.'));reader.readAsDataURL(blob);});}
export function svgText(data){return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(data.split(',')[1]),character=>character.charCodeAt(0)));}
export async function safeLogoFile(file){
 if(!file?.size||file.size>2097152)throw Error('Choose a PNG or SVG up to 2 MB.');
 if(file.type==='image/svg+xml'){logoSvg(await file.text());return (await exportLogo(file,sources.logo)).source;}
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 if(file.type!=='image/png'||![137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))throw Error('Choose a PNG or SVG logo.');
 return (await exportLogo(file,sources.logo)).source;
}
export async function sourceLogoData(file){
 const source=await safeLogoFile(file),data=await blobData(source);
 if(!readLogoData(data))throw Error('This logo exceeds the profile size limit. Its original remains in your library.');
 return data;
}
