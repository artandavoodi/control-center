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
export async function safeLogoFile(file,{existing=false}={}){
 if(!file?.size||file.size>2097152)throw Error('Choose a PNG or SVG up to 2 MB.');
 if(file.type==='image/svg+xml'){const source=logoSvg(await file.text());if(!existing)return (await exportLogo(file,sources.logo)).source;return source;}
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 if(file.type!=='image/png'||![137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))throw Error('Choose a PNG or SVG logo.');
 if(existing){const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();if(!image.naturalWidth||!image.naturalHeight||Math.max(image.naturalWidth,image.naturalHeight)>sources.logo.maxDimension)throw Error('The saved logo dimensions are not supported.');return file;}finally{URL.revokeObjectURL(url);}}
 return (await exportLogo(file,sources.logo)).source;
}
export async function sourceLogoData(file,options){
 const source=await safeLogoFile(file,options),data=await blobData(source);
 if(!readLogoData(data))throw Error('This logo exceeds the profile size limit. Its original remains in your library.');
 return data;
}
export async function tintPngLogo(data,color,document=globalThis.document){
 if(!/^#[0-9a-f]{6}$/i.test(color||''))return data;
 const image=new document.defaultView.Image();image.src=data;await image.decode();
 if(!image.naturalWidth||!image.naturalHeight||Math.max(image.naturalWidth,image.naturalHeight)>sources.logo.maxDimension)throw Error('The logo dimensions are not supported.');
 const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
 const context=canvas.getContext('2d');context.drawImage(image,0,0);context.globalCompositeOperation='source-in';context.fillStyle=color;context.fillRect(0,0,canvas.width,canvas.height);
 return canvas.toDataURL('image/png');
}
export async function paintedLogoSvg(source,color,document=globalThis.document){
 const text=await logoSvg(source).text(),view=document.defaultView,svg=new view.DOMParser().parseFromString(text,'image/svg+xml').documentElement;
 if(/^#[0-9a-f]{6}$/i.test(color||'')){
  if(!svg.hasAttribute('fill'))svg.setAttribute('fill',color);svg.setAttribute('color',color);
  for(const node of [svg,...svg.querySelectorAll('*')])for(const paint of ['fill','stroke','stop-color'])if(node.hasAttribute(paint)&&node.getAttribute(paint).toLowerCase()!=='none')node.setAttribute(paint,color);
 }
 return new view.XMLSerializer().serializeToString(svg);
}
export async function tintLogoData(data,color,document=globalThis.document){
 if(!/^#[0-9a-f]{6}$/i.test(color||''))return data;
 return data.startsWith('data:image/svg+xml;')?blobData(new Blob([await paintedLogoSvg(svgText(data),color,document)],{type:'image/svg+xml'})):tintPngLogo(data,color,document);
}
