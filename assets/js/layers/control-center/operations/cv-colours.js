import sources from '../../../../data/control-center/cv-preview.json' with {type:'json'};
import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {createColourField} from './shared/colour-field.js';
import {profileQrColourError} from './profile-qr.js';
import {showSaveConfirmation} from './shared/toast.js';

export function bindCvColours(host,{read,update,e,icon,channel}){
 const validationMessages=new WeakMap();
 const assignments=()=>[{id:'',label:'Not assigned'},...config.presentation.colors.filter(field=>!field.channels||field.channels.includes(channel())).map(field=>({id:field.id,label:field.label}))];
 host.classList.add('studio-account');host.innerHTML=`<div class="studio-colour-options"><div data-colour-swatches></div><button type="button" class="control-center-inline-action" data-open-colours>${icon(sources.colours.icon)}<span>Custom colours</span></button></div><dialog class="control-center-contract-options" aria-label="Custom colours"><header class="control-center-dialog-header"><h2>Custom colours</h2><button type="button" class="global-close-button" aria-label="Close custom colours"></button></header><div data-colour-fields></div><button type="button" class="control-center-inline-action" data-add-colour>${icon(config.icons.add)}<span>Add colour</span></button></dialog>`;
 const dialog=host.querySelector('dialog'),fields=host.querySelector('[data-colour-fields]'),add=host.querySelector('[data-add-colour]');
 const values=()=>[...fields.children].map(row=>({color:row.querySelector('input[type=text]').value,assignment:row.querySelector('select').value}));
 const source=()=>read().palette||config.presentation.colors.flatMap(field=>read()[field.id]?[{color:read()[field.id],assignment:field.id}]:[]);
 function syncAssignments(rows){for(const [index,row]of [...fields.children].entries()){const select=row.querySelector('select');for(const option of select.options)option.disabled=Boolean(option.value&&rows.some((item,other)=>other!==index&&item.assignment===option.value));select.setCustomValidity(select.value&&rows.some((item,other)=>other!==index&&item.assignment===select.value)?'Assign each role once.':'');}}
 function changed(){
  const rows=values();renderSwatches(rows);syncAssignments(rows);add.disabled=rows.length>=config.palette.maxColors;
  for(const [index,row]of [...fields.children].entries()){
   const input=row.querySelector('input[type=text]'),message=rows[index].assignment==='qrColor'?profileQrColourError(rows[index].color):'';
   input.setCustomValidity(message);if(message&&validationMessages.get(input)!==message)showSaveConfirmation(message,dialog);validationMessages.set(input,message);
  }
  if([...fields.querySelectorAll('input,select')].every(input=>input.checkValidity()))update({...read(),palette:rows});
 }
 function append(value){const row=createColourField({color:value.color,assignment:value.assignment,assignments:assignments(),labels:config.palette.labels,onChange:changed,onRemove:entry=>{entry.remove();changed();},initializeClose:entry=>window.NeuroartanCloseButtons?.initCloseButtonPrimitive(entry)});fields.append(row);for(const input of row.querySelectorAll('input,select'))input.addEventListener('invalid',()=>{if(!dialog.open)dialog.showModal();});}
 function renderSwatches(rows){const swatches=host.querySelector('[data-colour-swatches]');swatches.replaceChildren();for(const [index,value]of (rows.length?rows:sources.colours.defaultColors.map(row=>({color:row.value}))).entries()){if(!/^#[0-9a-f]{6}$/i.test(value.color))continue;const button=document.createElement('button');button.type='button';button.dataset.colourSwatch=value.color;button.style.backgroundColor=value.color;button.setAttribute('aria-label','Edit '+value.color.toUpperCase());button.onclick=()=>{if(!rows.length){append({color:value.color,assignment:''});changed();}dialog.showModal();fields.children[index]?.querySelector('input[type=text]').focus();};swatches.append(button);}}
 let activeChannel=channel();const fill=()=>{const switched=activeChannel!==channel();activeChannel=channel();if(!switched&&fields.contains(document.activeElement))return;const rows=source();renderSwatches(rows);if(!switched&&JSON.stringify(values())===JSON.stringify(rows))return;fields.replaceChildren();for(const row of rows)append(row);syncAssignments(rows);add.disabled=rows.length>=config.palette.maxColors;};
 host.querySelector('[data-open-colours]').onclick=()=>{fill();dialog.showModal();};host.querySelector('[aria-label="Close custom colours"]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>host.querySelector('[data-open-colours]').focus());add.onclick=()=>{if(fields.children.length>=config.palette.maxColors)return;append({color:getComputedStyle(host).getPropertyValue('--color-black').trim(),assignment:''});changed();};window.NeuroartanCloseButtons?.initCloseButtonPrimitive(host);fill();return fill;
}
