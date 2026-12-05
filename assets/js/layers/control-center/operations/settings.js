import {mountThemeControls} from './theme.js';
import {mountProfile} from './profile.js';
import {readView,writeView} from './view-state.js';
import appearance from '../../../../data/control-center/appearance.json' with {type:'json'};
export function mountSettings(context){
 const {content,onTheme,onReset,user,e}=context;
 content.innerHTML='<section class="control-center-profile"><nav class="control-center-settings-tabs" aria-label="Personal settings"><button type="button" data-setting="appearance" aria-pressed="true">Appearance</button><button type="button" data-setting="details" aria-pressed="false">Personal details</button><button type="button" data-setting="security" aria-pressed="false">Security</button></nav><div data-setting-content></div></section>';
 const pane=content.querySelector('[data-setting-content]');let revision=0;
 function show(category){
  writeView('settings',category);
  const turn=++revision;
  content.querySelectorAll('[data-setting]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.setting===category)));
  if(category==='appearance'){
   pane.innerHTML=`<h2>Appearance</h2><fieldset class="control-center-appearance"><legend>Theme</legend>${[{id:'system',label:'System'},{id:'light',label:'Light'},{id:'dark',label:'Dark'},...appearance.presets,{id:'custom',label:'Custom'}].map(item=>`<label><input type="radio" name="appearance" value="${item.id}">${item.label}</label>`).join('')}</fieldset><label>Contrast<select name="contrast"><option value="low">Low</option><option value="standard">Standard</option><option value="high">High</option></select></label><fieldset class="control-center-appearance" data-custom-theme hidden><legend>Colors</legend>${Object.entries({accent:'Accent',accentHover:'Accent hover',background:'Background',text:'Text',surface:'Surface',border:'Border'}).map(([key,label])=>`<label>${label}<input type="color" data-custom-color="${key}" aria-label="${label} color"></label>`).join('')}</fieldset><p role="status" data-appearance-status></p>`;
   mountThemeControls(pane,onTheme);
  }else if(category==='security'){
   pane.innerHTML=`<h2>Password and sign-in</h2><p>${e(user.email)}</p><p>${e(user.email_confirmed_at?'Email verified':'Email verification required')}</p><p>Request a secure link to change your password. Your permissions stay unchanged.</p><button type="button" data-reset-password>Send password reset link</button>`;
   pane.querySelector('button').addEventListener('click',onReset);
  }else{
   pane.innerHTML='<p role="status">Loading personal details...</p>';
   mountProfile({...context,content:pane,isCurrent:()=>context.isCurrent()&&turn===revision}).catch(()=>{if(turn===revision)pane.textContent='Your personal details could not be loaded. Please try again.';});
  }
 }
 content.querySelectorAll('[data-setting]').forEach(button=>button.addEventListener('click',()=>show(button.dataset.setting)));const saved=readView('settings','appearance');show(['appearance','details','security'].includes(saved)?saved:'appearance');
}
