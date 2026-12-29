import config from '../../../../data/control-center/cv-motion.json' with {type:'json'};
import {cvMotionSections,normalizeCvMotion,cvMotionPreset,detectCvMotionPreset} from './cv-motion-model.js';

export function renderCvMotionControls(host,{read,update,replay,section=null,channel=()=> 'public'}){
 if(section!==null&&!cvMotionSections.some(item=>item.id===section))throw Error('Unknown profile motion section.');
 const document=host.ownerDocument,root=document.createElement('section'),notice=document.createElement('p'),scopeLabel=document.createElement('label'),scope=document.createElement('select'),fields=document.createElement('div'),button=document.createElement('button');
 root.className='control-center-cv-output';root.dataset.cvMotionControls='';notice.className='control-center-field-note';notice.textContent=config.notice+' '+config.panelNotice;scopeLabel.textContent=config.scope;scope.setAttribute('aria-label',config.scope);scopeLabel.append(scope);fields.className='control-center-cv-output';button.type='button';button.className='ui-button';button.textContent=config.replay;root.append(notice,scopeLabel,fields,button);host.replaceChildren(root);
 for(const item of [{id:'',label:config.global},...cvMotionSections]){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;scope.append(option);}scope.value=section||'';scopeLabel.hidden=section!==null;
 let currentSection=section;
 const makeSelect=(items)=>{const select=document.createElement('select');for(const item of items){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;select.append(option);}return select;};
 const presetLabel=document.createElement('label'),presetCaption=document.createElement('span'),preset=makeSelect(config.presets),custom=document.createElement('option');
 presetCaption.dataset.cvLabel='';presetCaption.textContent=config.presetLabel;preset.setAttribute('aria-label',config.presetLabel);preset.dataset.motionPreset='';custom.value='custom';custom.textContent=config.presetCustom;custom.disabled=true;preset.append(custom);presetLabel.append(presetCaption,preset);root.prepend(presetLabel);
 const syncPreset=()=>{preset.value=detectCvMotionPreset(read());preset.disabled=channel()!=='public';};
 preset.onchange=event=>{event.stopPropagation();if(channel()!=='public'){syncPreset();return;}const selected=preset.value;
  if(detectCvMotionPreset(read())==='custom'&&!document.defaultView.confirm(config.presetReplace)){syncPreset();return;}
  update(cvMotionPreset(selected));refresh();
 };
 function refresh(){
  const active=fields.contains(document.activeElement)?document.activeElement.name:null;
  const value=normalizeCvMotion(read()),publicView=channel()==='public';root.hidden=!publicView;syncPreset();fields.replaceChildren();button.disabled=!publicView;button.hidden=!replay;
  for(const target of config.targets.filter(item=>!currentSection||config.sectionTargets.includes(item.id))){
   const group=document.createElement('fieldset'),legend=document.createElement('legend');group.className='control-center-layout-group';legend.textContent=target.label;group.append(legend);fields.append(group);
   const inherited=Boolean(currentSection&&!value.sections[currentSection]?.[target.id]),settings=value.sections[currentSection]?.[target.id]||value.targets[target.id];
   if(currentSection){const label=document.createElement('label'),check=document.createElement('input');label.className='control-center-operation-check';check.type='checkbox';check.checked=inherited;check.dataset.motionInherit=target.id;label.append(check,document.createTextNode(config.inherit));group.append(label);}
   for(const field of [...Object.keys(config.labels)].filter(id=>!id.startsWith('exit')||target.supportsExit)){
    const exitField=field.startsWith('exit')&&field!=='exit',base=exitField?field[4].toLowerCase()+field.slice(5):field,label=document.createElement('label');label.textContent=target.labels?.[field]||config.labels[field];label.hidden=exitField&&!settings.exit;let input;
    if(base==='effect'||base==='direction')input=makeSelect(base==='effect'?config.effects:config.directions);
    else {input=document.createElement('input');input.type=['fade','exit'].includes(base)?'checkbox':base==='scale'?'range':'number';if(config.limits[base]){[input.min,input.max]=config.limits[base].map(String);input.step='1';}if(base==='scale')input.className='ui-slider';if(base==='duration')input.placeholder=config.sharedTiming;}
    input.name='motion:'+target.id+':'+field;input.dataset.motionTarget=target.id;input.dataset.motionField=field;input.disabled=inherited||channel()!=='public'||(exitField?(!settings.exit||(base!=='effect'&&settings.exitEffect==='none')):(field!=='effect'&&field!=='exit'&&settings.effect==='none'));
    if(input.type==='checkbox'){input.checked=settings[field];label.className='control-center-operation-check';label.prepend(input);}else{input.value=settings[field]??'';label.append(input);}
    if(base==='scale'){const output=document.createElement('output');output.textContent=settings[field]+'%';label.append(output);}group.append(label);
   }
  }
  if(active){const input=[...fields.querySelectorAll('input,select')].find(input=>input.name===active);if(input&&!input.disabled)input.focus({preventScroll:true});}
 }
 function change(event){
  const input=event.target;if(!input.dataset.motionTarget&&!input.dataset.motionInherit)return;event.stopPropagation();if(channel()!=='public')return;
  const value=normalizeCvMotion(read()),target=input.dataset.motionTarget||input.dataset.motionInherit;
  if(input.dataset.motionInherit){if(input.checked){delete value.sections[currentSection]?.[target];if(!Object.keys(value.sections[currentSection]||{}).length)delete value.sections[currentSection];}else(value.sections[currentSection]??={})[target]={...value.targets[target]};}
  else{const field=input.dataset.motionField,base=field.startsWith('exit')&&field!=='exit'?field[4].toLowerCase()+field.slice(5):field,settings=currentSection?value.sections[currentSection][target]:value.targets[target];settings[field]=input.type==='checkbox'?input.checked:config.limits[base]?(input.value===''?null:Number(input.value)):input.value;}
  const normalized=normalizeCvMotion(value);update(normalized);syncPreset();if(input.type==='range'){input.nextElementSibling.textContent=input.value+'%';}else if(input.type==='number')input.value=(currentSection?normalized.sections[currentSection][target]:normalized.targets[target])[input.dataset.motionField]??'';else refresh();
 }
 scope.onchange=event=>{event.stopPropagation();currentSection=scope.value||null;refresh();};fields.addEventListener('change',change);fields.addEventListener('input',event=>{if(event.target.type==='range')change(event);else event.stopPropagation();});button.onclick=()=>replay?.(currentSection);refresh();
 return {refresh,destroy(){fields.removeEventListener('change',change);root.remove();}};
}
