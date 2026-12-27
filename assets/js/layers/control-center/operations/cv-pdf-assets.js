import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {assetUrl} from './assets.js';
import {cvLinks} from './cv-links.js';
import {personalDetailItems} from './profile-personal.js';

const icons=new Map();
async function raster(path,color,document){
 const url=assetUrl('/registry/icons/public/assets/'+path),key=url+color;if(icons.has(key))return icons.get(key);
 const pending=(async()=>{const image=new document.defaultView.Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=config.pdfLayout.iconRasterSize;const context=canvas.getContext('2d');context.drawImage(image,0,0,canvas.width,canvas.height);context.globalCompositeOperation='source-in';context.fillStyle=color;context.fillRect(0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png');})();icons.set(key,pending);if(icons.size>config.pdfLayout.iconCacheLimit)icons.delete(icons.keys().next().value);try{return await pending;}catch{icons.delete(key);throw Error('A profile icon could not be loaded. Please try again.');}
}
export async function cvPdfIcons(cv,options,document){
 const paths=new Set(Object.entries(config.contactIcons).filter(([field])=>cv[field]).map(([,path])=>path));
 const personal=personalDetailItems(cv.pdf_personal_details??cv.personal_details,options),coloured=new Set(personal.filter(field=>field.preserveColor).map(field=>field.icon));
 for(const field of personal)paths.add(field.icon);
 for(const link of cvLinks(cv))if(!link.logo)paths.add((config.socialLinks.find(field=>field.id===link.platform)||config.socialLinks[0]).icon);
 if(config.sections.some(section=>cv[section.id]?.some(row=>row.url)))paths.add(config.icons.external);
 const color=options.iconsColor||options.textColor||'#000000';return Object.fromEntries(await Promise.all([...paths].map(async path=>{
  if(!coloured.has(path))return [path,await raster(path,color,document)];
  const response=await document.defaultView.fetch(assetUrl('/registry/icons/public/assets/'+path));if(!response.ok)throw Error('A profile flag could not be loaded. Please try again.');
  const bytes=new Uint8Array(await response.arrayBuffer());return [path,'data:image/svg+xml;base64,'+document.defaultView.btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join(''))];
 })));
}
