import config from '../../../../data/control-center/cv-motion.json' with {type:'json'};
import profileConfig from '../../../../data/control-center/cv.json' with {type:'json'};

export const cvMotionSections=[{id:'personal',label:profileConfig.personalLabel},...profileConfig.sections.map(({id,label})=>({id,label})),{id:'links',label:profileConfig.linksLabel}];
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function rule(value,more=false){
 const input=object(value)?value:{},result={...config.defaults};
 if(config.effects.some(item=>item.id===input.effect))result.effect=input.effect;
 if(config.directions.some(item=>item.id===input.direction))result.direction=input.direction;
 if(typeof input.fade==='boolean')result.fade=input.fade;
 for(const field of Object.keys(config.limits))if(Number.isFinite(input[field])){const [min,max]=config.limits[field];result[field]=Math.round(Math.max(min,Math.min(max,input[field])));}
 if(more){Object.assign(result,config.exitDefaults);result.exit=input.exit===true;const exit=rule({effect:input.exitEffect,duration:input.exitDuration,direction:input.exitDirection,fade:input.exitFade,scale:input.exitScale});for(const [field,value]of Object.entries(exit))result['exit'+field[0].toUpperCase()+field.slice(1)]=value;}
 return result;
}
export function normalizeCvMotion(value,{channel='public'}={}){
 const result={version:config.version,targets:Object.fromEntries(config.targets.map(({id})=>[id,rule(null,id==='more')])),sections:{}};
 if(channel!=='public'||!object(value)||(value.version!==undefined&&value.version!==config.version))return result;
 for(const {id}of config.targets)result.targets[id]=rule(object(value.targets)?value.targets[id]:null,id==='more');
 if(object(value.sections))for(const {id}of cvMotionSections){const source=value.sections[id];if(!object(source))continue;const overrides={};for(const target of config.sectionTargets)if(Object.hasOwn(source,target)&&object(source[target]))overrides[target]=rule(source[target]);if(Object.keys(overrides).length)result.sections[id]=overrides;}
 return result;
}
export function cvMotionRule(value,target,section){const normalized=normalizeCvMotion(value);return normalized.sections[section]?.[target]||normalized.targets[target]||{...config.defaults};}
