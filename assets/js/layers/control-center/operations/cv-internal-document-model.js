import config from '../../../../data/control-center/internal-documents.json' with {type:'json'};
import profileConfig from '../../../../data/control-center/cv.json' with {type:'json'};
import {readLogoData} from './cv-asset-codec.js';

const limits=config.limits;
export function internalDocumentProfileUrl(value){
 if(typeof value!=='string'||value.length>config.customization.textLimits.profileUrl||/[\s\u0000-\u001f<>"\\]/.test(value))return '';
 const authority=/^https:\/\/([^/?#]+)(?:[/?#]|$)/i.exec(value),parts=authority&&/^([a-z0-9.-]+|\[[0-9a-f:]+\])(?::([0-9]{1,5}))?$/i.exec(authority[1]);
 if(!parts||parts[2]&&(Number(parts[2])<1||Number(parts[2])>65535))return '';
 if(!parts[1].startsWith('[')&&(parts[1].length>253||parts[1].split('.').some(label=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))))return '';
 try{const url=new URL(value);return url.protocol==='https:'&&url.hostname&&!url.username&&!url.password?url.href:'';}catch{return '';}
}
function pngSize(value){
 try{
  const bytes=Uint8Array.from(atob(value),char=>char.charCodeAt(0));
  if(bytes.length<67||![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((byte,index)=>bytes[index]===byte)||![0,0,0,0,73,69,78,68,174,66,96,130].every((byte,index)=>bytes[bytes.length-12+index]===byte))return null;
  const view=new DataView(bytes.buffer),width=view.getUint32(16),height=view.getUint32(20);return width&&height?{width,height}:null;
 }catch{return null;}
}
export function normalizeInternalDocument(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value))value={};
 const result=Object.fromEntries(Object.entries(limits).map(([field,max])=>[field,typeof value[field]==='string'?value[field].trim().slice(0,max):'']));
 result.category=config.categories.some(category=>category.id===value.category)?value.category:config.categories[0].id;
 result.date=typeof value.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value.date)&&Number.isFinite(Date.parse(value.date))&&new Date(value.date).toISOString().slice(0,10)===value.date?value.date:'';
 result.showDate=value.showDate===true;result.logo=readLogoData(value.logo)||'';result.includeSignature=value.includeSignature===true;
 if(result.logo.startsWith('data:image/png;')&&!pngSize(result.logo.split(',')[1]))result.logo='';
 result.signature=typeof value.signature==='string'&&value.signature.length<=350000&&/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(value.signature)?value.signature:'';
 const size=result.signature&&pngSize(result.signature);if(!size||size.width>2000||size.height>1000)result.signature='';
 const layout=value.layout&&typeof value.layout==='object'&&!Array.isArray(value.layout)?value.layout:{};result.layout={...config.defaults};
 for(const [field,[minimum,maximum]]of Object.entries(config.ranges))if(Number.isFinite(layout[field]))result.layout[field]=Math.max(minimum,Math.min(maximum,layout[field]));
 if(profileConfig.presentation.fonts.some(font=>font.id===layout.font))result.layout.font=layout.font;
 for(const field of ['headerAlignment','footerAlignment'])if(['left','center','right'].includes(layout[field]))result.layout[field]=layout[field];
 result.layout.logoPosition=['left','center','right'].includes(layout.logoPosition)?layout.logoPosition:result.layout.headerAlignment;
 for(const field of ['pageNumbers','headerDivider','footerDivider'])if(typeof layout[field]==='boolean')result.layout[field]=layout[field];
 // Optional extensions stay absent in legacy snapshots; defaults belong to presentation only.
 for(const {flag} of Object.values(config.fieldOptions))if(typeof value[flag]==='boolean')result[flag]=value[flag];
 for(const [field,max] of Object.entries(config.customization.textLimits))if(typeof value[field]==='string')result[field]=value[field].trim().slice(0,max);
 for(const [field,[minimum,maximum]] of Object.entries(config.customization.ranges))if(Number.isFinite(layout[field]))result.layout[field]=Math.max(minimum,Math.min(maximum,layout[field]));
 for(const field of config.customization.fonts)if(profileConfig.presentation.fonts.some(font=>font.id===layout[field]))result.layout[field]=layout[field];
 for(const field of config.customization.alignments)if(config.alignments.some(choice=>choice.id===layout[field]))result.layout[field]=layout[field];
 if(config.customization.placements.some(choice=>choice.id===layout.contactPlacement))result.layout.contactPlacement=layout.contactPlacement;
 if(config.profileLink.placements.some(choice=>choice.id===layout.profileLinkPlacement))result.layout.profileLinkPlacement=layout.profileLinkPlacement;
 if(typeof value.profileLinkClickable==='boolean')result.profileLinkClickable=value.profileLinkClickable;
 return result;
}

export function internalDocumentLayout(value={}){
 const {layout}=normalizeInternalDocument(value),result={...config.customization.defaults,...layout};
 for(const [field,parent] of Object.entries(config.customization.inherit))if(result[field]===undefined)result[field]=layout[parent];
 return result;
}

export function applyInternalDocumentTemplate(value,id){
 const template=config.templates.items.find(item=>item.id===id);
 if(!template)throw RangeError('Unknown document layout.');
 const layout={...value.layout};for(const field of config.templates.fields)delete layout[field];
 return {...value,layout:{...layout,...template.layout}};
}

export function detectInternalDocumentTemplate(value){
 const signature=input=>{const layout=internalDocumentLayout(input);return JSON.stringify(config.templates.fields.map(field=>layout[field]));};
 const current=signature(value);
 return config.templates.items.find(item=>signature({layout:item.layout})===current)?.id||'custom';
}
