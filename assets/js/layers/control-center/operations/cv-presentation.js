import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {profileSectionOrder} from './cv-section-order.js';
import {dobDisplayField,normalizeDobDisplay} from './cv-presentation-dates.js';
import {readLogoData} from './cv-asset-codec.js';
import {normalizeCvMotion} from './cv-motion-model.js';
export const cvPresentationDefaults={photo:true,photoPosition:'left',photoShape:'square',qr:false,qrPlacement:'header',qrPosition:'right',namePosition:'left',biographyPosition:'left',biographyFont:'noto',nameScale:100,bodyScale:100,photoScale:100,separator:true,entrySeparators:true,nameFont:'noto',bodyFont:'noto',...Object.fromEntries(config.entryTypography.roles.map(role=>[role.font,config.entryTypography.inherit.id])),...Object.fromEntries([...config.publicLayout.selects,...config.publicLayout.effects,...config.entryLayout.selects,...config.entryLayout.effects].map(field=>[field.id,field.default]))};
export function layoutFieldVisible(field,values,channel){
 if(field?.channels&&!field.channels.includes(channel))return false;
 const conditions=config.layoutConditions[field?.id];
 return !conditions||conditions.some(condition=>Object.entries(condition).every(([key,expected])=>typeof expected==='boolean'?Boolean(values[key])===expected:Array.isArray(values[key])?values[key].includes(expected):values[key]===expected));
}
export function normalizeCvPresentation(value={}, {channel='pdf'}={}){
 const result={...cvPresentationDefaults,...Object.fromEntries([...config.skillsLayout.selects,...config.skillsLayout.effects].map(field=>[field.id,field.default])),dobDisplay:dobDisplayField.default};if(channel==='public')result.motion=normalizeCvMotion(value?.motion);if(!value||typeof value!=='object')return result;
 for(const field of config.skillsLayout.selects)result[field.id]=field.options.some(option=>option.id===value[field.id])?value[field.id]:field.default;
 for(const field of config.skillsLayout.effects)result[field.id]=typeof value[field.id]==='boolean'?value[field.id]:field.default;
 result.dobDisplay=normalizeDobDisplay(value.dobDisplay);
 for(const field of config.presentation.selects||[])result[field.id]=field.options.some(option=>option.id===value[field.id])?value[field.id]:field.default;
 result.sectionOrder=profileSectionOrder(value.sectionOrder,channel);
 result.hiddenSections=Array.isArray(value.hiddenSections)?[...new Set(value.hiddenSections.filter(id=>[...config.sections.map(section=>section.id),'links'].includes(id)))]:[];
 const linkSections=['personal',...config.sections.map(section=>section.id)];
 result.publicLinksSections=Array.isArray(value.publicLinksSections)?[...new Set(value.publicLinksSections.filter(section=>linkSections.includes(section)))]:linkSections;
 for(const field of config.presentation.textFields)result[field.id]=typeof value[field.id]==='string'?value[field.id].trim().slice(0,field.maxLength):field.default;
 if(channel==='public')for(const field of config.entryLayout.selects)if(field.publicDefault&&!field.options.some(option=>option.id===value[field.id]))result[field.id]=field.publicDefault;
 if(value.sectionSpacing&&typeof value.sectionSpacing==='object'){result.sectionSpacing={};for(const section of config.sections){const settings=value.sectionSpacing[section.id];if(!settings||typeof settings!=='object')continue;result.sectionSpacing[section.id]=Object.fromEntries(config.sectionSpacingFields.filter(field=>Number.isFinite(settings[field.id])).map(field=>[field.id,Math.max(0,Math.min(config.sectionSpacingLimit,settings[field.id]))]));}}
 result.useNameLogo=value.useNameLogo===true;result.nameLogoRole=config.logoRoles.some(role=>role.id===value.nameLogoRole)?value.nameLogoRole:'wordmark';
 for(const field of ['photo','qr','separator','entrySeparators',...config.publicLayout.effects.map(field=>field.id),...config.entryLayout.effects.map(field=>field.id)])if(typeof value[field]==='boolean')result[field]=value[field];
 for(const field of [...config.publicLayout.selects,...config.entryLayout.selects])if(field.options.some(option=>option.id===value[field.id]))result[field.id]=value[field.id];
 if(['header','footer'].includes(value.qrPlacement))result.qrPlacement=value.qrPlacement;
 result.brandLogoRole=config.logoRoles.some(role=>role.id===value.brandLogoRole)?value.brandLogoRole:'wordmark';
 if(value.brandLogos&&typeof value.brandLogos==='object'){result.brandLogos={};for(const role of config.logoRoles){const image=readLogoData(value.brandLogos[role.id]);if(image)result.brandLogos[role.id]=image;}}
 for(const field of ['photoPosition','qrPosition','namePosition','biographyPosition'])if(['left','center','right'].includes(value[field]))result[field]=value[field];
 if(['square','circle'].includes(value.photoShape))result.photoShape=value.photoShape;
 for(const field of config.presentation.scales){
  if(field.defaultToken&&!Number.isFinite(value[field.id])){delete result[field.id];continue;}
  // Legacy icon name artwork did not use the text-name scale.
  const inherit=field.legacyFrom&&!(field.id==='nameLogoScale'&&result.nameLogoRole==='icon');
  const candidate=Number.isFinite(value[field.id])?value[field.id]:inherit&&Number.isFinite(value[field.legacyFrom])?value[field.legacyFrom]:field.default??100;
  result[field.id]=Math.min(field.max??150,Math.max(field.min??75,candidate));
 }
 for(const field of ['nameFont','bodyFont','biographyFont'])if(config.presentation.fonts.some(font=>font.id===value[field]))result[field]=value[field];
 for(const {font:field}of config.entryTypography.roles)if(config.presentation.fonts.some(font=>font.id===value[field])||value[field]===config.entryTypography.inherit.id)result[field]=value[field];
 for(const {id:field} of config.presentation.colors)if(/^#[0-9a-f]{6}$/i.test(value[field]||''))result[field]=value[field].toLowerCase();
 if(Array.isArray(value.palette)&&value.palette.length<=config.palette.maxColors&&value.palette.every(row=>row&&/^#[0-9a-f]{6}$/i.test(row.color)&&['',...config.presentation.colors.map(field=>field.id)].includes(row.assignment))&&new Set(value.palette.filter(row=>row.assignment).map(row=>row.assignment)).size===value.palette.filter(row=>row.assignment).length){result.palette=value.palette.map(row=>({color:row.color.toLowerCase(),assignment:row.assignment}));for(const field of config.presentation.colors)delete result[field.id];for(const row of result.palette)if(row.assignment)result[row.assignment]=row.color;}
 if(typeof value.photoData==='string'&&value.photoData.length<=config.portraitExport[channel==='public'?'public':'pdf'].maxLength&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.photoData))result.photoData=value.photoData;
 if(readLogoData(value.logoData))result.logoData=readLogoData(value.logoData);
 if(typeof value.headerData==='string'&&value.headerData.length<=50000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.headerData))result.headerData=value.headerData;
 if(result.brandLogos){const role=result.brandLogos[result.brandLogoRole]?result.brandLogoRole:['wordmark','icon','symbol','favicon'].find(role=>result.brandLogos[role]);if(role){result.brandLogoRole=role;result.logoData=result.brandLogos[role];}else delete result.logoData;}
 return result;
}
