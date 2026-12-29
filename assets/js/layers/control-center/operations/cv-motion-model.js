import config from '../../../../data/control-center/cv-motion.json' with {type:'json'};
import profileConfig from '../../../../data/control-center/cv.json' with {type:'json'};

export const cvMotionSections=[{id:'personal',label:profileConfig.personalLabel},...profileConfig.sections.map(({id,label})=>({id,label})),{id:'links',label:profileConfig.linksLabel}];
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function rule(value,withExit=false,defaults={}){
 const input=object(value)?value:{},result={...config.defaults};
 for(const field of Object.keys(result))if(Object.hasOwn(defaults,field))result[field]=defaults[field];
 if(config.effects.some(item=>item.id===input.effect))result.effect=input.effect;
 if(config.directions.some(item=>item.id===input.direction))result.direction=input.direction;
 if(typeof input.fade==='boolean')result.fade=input.fade;
 for(const field of Object.keys(config.limits))if(Number.isFinite(input[field])){const [min,max]=config.limits[field];result[field]=Math.round(Math.max(min,Math.min(max,input[field])));}
 if(withExit){
  for(const [field,value]of Object.entries(config.exitDefaults))result[field]=defaults[field]??value;
  if(typeof input.exit==='boolean')result.exit=input.exit;
  const exitDefaults=Object.fromEntries(Object.keys(config.defaults).map(field=>[field,result['exit'+field[0].toUpperCase()+field.slice(1)]]));
  const exit=rule({effect:input.exitEffect,duration:input.exitDuration,direction:input.exitDirection,fade:input.exitFade,scale:input.exitScale},false,exitDefaults);
  for(const [field,value]of Object.entries(exit))result['exit'+field[0].toUpperCase()+field.slice(1)]=value;
 }
 return result;
}
export function normalizeCvMotion(value,{channel='public'}={}){
 const targetRule=(target,input)=>rule(input,target.supportsExit===true,channel==='public'?target.defaults:{});
 const result={version:config.version,targets:Object.fromEntries(config.targets.map(target=>[target.id,targetRule(target,null)])),sections:{}};
 if(channel!=='public'||!object(value)||(value.version!==undefined&&value.version!==config.version))return result;
 for(const target of config.targets)result.targets[target.id]=targetRule(target,object(value.targets)?value.targets[target.id]:null);
 if(object(value.sections))for(const {id}of cvMotionSections){const source=value.sections[id];if(!object(source))continue;const overrides={};for(const target of config.sectionTargets)if(Object.hasOwn(source,target)&&object(source[target]))overrides[target]=rule(source[target]);if(Object.keys(overrides).length)result.sections[id]=overrides;}
 return result;
}
export function cvMotionRule(value,target,section){const normalized=normalizeCvMotion(value);return normalized.sections[section]?.[target]||normalized.targets[target]||{...config.defaults};}

export function cvMotionPreset(id,{channel='public'}={}){
 const preset=config.presets.find(item=>item.id===id);if(!preset)throw RangeError('Unknown profile motion preset.');
 return normalizeCvMotion({version:config.version,targets:Object.fromEntries(config.targets.map(target=>[target.id,{...config.defaults,...config.exitDefaults,...preset.settings,...preset.targets?.[target.id]}])),sections:{}},{channel});
}
export function detectCvMotionPreset(value,{channel='public'}={}){
 const normalized=normalizeCvMotion(value,{channel});
 return config.presets.find(preset=>JSON.stringify(cvMotionPreset(preset.id,{channel}))===JSON.stringify(normalized))?.id||'custom';
}
