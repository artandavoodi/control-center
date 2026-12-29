import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {normalizeCvPresentation} from './cv-presentation.js';

export function cvLayoutPresetFields(channel='pdf'){
 if(!Object.hasOwn(config.layoutPresets.channelFields,channel))throw RangeError('Unknown profile layout channel.');
 return [...config.layoutPresets.fields,...config.layoutPresets.channelFields[channel]];
}
export function cvLayoutPresetValues(id,{channel='pdf'}={}){
 const fields=cvLayoutPresetFields(channel),preset=config.layoutPresets.items.find(item=>item.id===id);
 if(!preset)throw RangeError('Unknown profile layout preset.');
 const source={...preset.values,...preset.channels?.[channel]};
 if(preset.sectionSpacing)source.sectionSpacing=Object.fromEntries(config.sections.map(section=>[section.id,{...preset.sectionSpacing}]));
 const normalized=normalizeCvPresentation(source,{channel});
 return Object.fromEntries(fields.filter(field=>Object.hasOwn(normalized,field)).map(field=>[field,normalized[field]]));
}
export function applyCvLayoutPreset(value,id,{channel='pdf'}={}){
 const result={...value};for(const field of cvLayoutPresetFields(channel))delete result[field];
 return {...result,...cvLayoutPresetValues(id,{channel})};
}
function signature(value,channel){
 const normalized=normalizeCvPresentation(value,{channel});
 return JSON.stringify(cvLayoutPresetFields(channel).map(field=>{
  if(field!=='sectionSpacing')return normalized[field];
  // Compare effective section spacing, including the existing channel fallbacks.
  return config.sections.map(section=>config.sectionSpacingFields.map(setting=>normalized.sectionSpacing?.[section.id]?.[setting.id]??
   (setting.id==='before'&&channel==='pdf'?normalized.sectionGap:setting.id==='entry'?normalized.entryGap:setting.default)));
 }));
}
export function detectCvLayoutPreset(value,{channel='pdf'}={}){
 cvLayoutPresetFields(channel);const current=signature(value,channel);
 return config.layoutPresets.items.find(preset=>signature(cvLayoutPresetValues(preset.id,{channel}),channel)===current)?.id||'custom';
}
