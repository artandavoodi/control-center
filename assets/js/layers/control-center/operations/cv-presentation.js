import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {profileSectionOrder} from './cv-section-order.js';
export const cvPresentationDefaults={photo:true,photoPosition:'left',photoShape:'square',qr:false,qrPlacement:'header',qrPosition:'right',namePosition:'left',biographyPosition:'left',biographyFont:'noto',nameScale:100,bodyScale:100,photoScale:100,separator:true,entrySeparators:true,nameFont:'noto',bodyFont:'noto',...Object.fromEntries([...config.publicLayout.selects,...config.publicLayout.effects,...config.entryLayout.selects,...config.entryLayout.effects].map(field=>[field.id,field.default]))};
export function normalizeCvPresentation(value={}, {channel='pdf'}={}){
 const result={...cvPresentationDefaults};if(!value||typeof value!=='object')return result;
 result.sectionOrder=profileSectionOrder(value.sectionOrder,channel);
 for(const field of config.presentation.textFields)result[field.id]=typeof value[field.id]==='string'?value[field.id].trim().slice(0,field.maxLength):field.default;
 if(channel==='public')for(const field of config.entryLayout.selects)if(field.publicDefault&&!field.options.some(option=>option.id===value[field.id]))result[field.id]=field.publicDefault;
 if(value.sectionSpacing&&typeof value.sectionSpacing==='object'){result.sectionSpacing={};for(const section of config.sections){const settings=value.sectionSpacing[section.id];if(!settings||typeof settings!=='object')continue;result.sectionSpacing[section.id]=Object.fromEntries(config.sectionSpacingFields.filter(field=>Number.isFinite(settings[field.id])).map(field=>[field.id,Math.max(0,Math.min(config.sectionSpacingLimit,settings[field.id]))]));}}
 result.useNameLogo=value.useNameLogo===true;result.nameLogoRole=config.logoRoles.some(role=>role.id===value.nameLogoRole)?value.nameLogoRole:'wordmark';
 for(const field of ['photo','qr','separator','entrySeparators',...config.publicLayout.effects.map(field=>field.id),...config.entryLayout.effects.map(field=>field.id)])if(typeof value[field]==='boolean')result[field]=value[field];
 for(const field of [...config.publicLayout.selects,...config.entryLayout.selects])if(field.options.some(option=>option.id===value[field.id]))result[field.id]=value[field.id];
 if(['header','footer'].includes(value.qrPlacement))result.qrPlacement=value.qrPlacement;
 result.brandLogoRole=config.logoRoles.some(role=>role.id===value.brandLogoRole)?value.brandLogoRole:'wordmark';
 if(value.brandLogos&&typeof value.brandLogos==='object'){result.brandLogos={};for(const role of config.logoRoles){const image=value.brandLogos[role.id];if(typeof image==='string'&&image.length<=50000&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))result.brandLogos[role.id]=image;}}
 for(const field of ['photoPosition','qrPosition','namePosition','biographyPosition'])if(['left','center','right'].includes(value[field]))result[field]=value[field];
 if(['square','circle'].includes(value.photoShape))result.photoShape=value.photoShape;
 for(const field of config.presentation.scales){result[field.id]=field.default??100;if(Number.isFinite(value[field.id]))result[field.id]=Math.min(field.max??150,Math.max(field.min??75,value[field.id]));}
 for(const field of ['nameFont','bodyFont','biographyFont'])if(config.presentation.fonts.some(font=>font.id===value[field]))result[field]=value[field];
 for(const {id:field} of config.presentation.colors)if(/^#[0-9a-f]{6}$/i.test(value[field]||''))result[field]=value[field].toLowerCase();
 if(Array.isArray(value.palette)&&value.palette.length<=config.palette.maxColors&&value.palette.every(row=>row&&/^#[0-9a-f]{6}$/i.test(row.color)&&['',...config.presentation.colors.map(field=>field.id)].includes(row.assignment))&&new Set(value.palette.filter(row=>row.assignment).map(row=>row.assignment)).size===value.palette.filter(row=>row.assignment).length){result.palette=value.palette.map(row=>({color:row.color.toLowerCase(),assignment:row.assignment}));for(const field of config.presentation.colors)delete result[field.id];for(const row of result.palette)if(row.assignment)result[row.assignment]=row.color;}
 if(typeof value.photoData==='string'&&value.photoData.length<=50000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.photoData))result.photoData=value.photoData;
 for(const [field,type]of [['logoData','png'],['headerData','jpeg']])if(typeof value[field]==='string'&&value[field].length<=50000&&new RegExp('^data:image/'+type+';base64,[A-Za-z0-9+/]+={0,2}$').test(value[field]))result[field]=value[field];
 if(result.brandLogos){const role=result.brandLogos[result.brandLogoRole]?result.brandLogoRole:['wordmark','icon','symbol','favicon'].find(role=>result.brandLogos[role]);if(role){result.brandLogoRole=role;result.logoData=result.brandLogos[role];}else delete result.logoData;}
 return result;
}
