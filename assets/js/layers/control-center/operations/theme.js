import {applyThemeState,getCurrentThemeState} from './shared/theme-system.js';
import appearance from '../../../../data/control-center/appearance.json' with {type:'json'};
import {resolveAppearanceTokens} from './shared/appearance-values.js';
const modes=new Set(['light','dark','system']);
const runtime=(window.__NEURO_MAIN_RUNTIME__ ||= {});
runtime.preferenceStorage={getItem:key=>localStorage.getItem('control-center.theme.'+key),setItem:(key,value)=>localStorage.setItem('control-center.theme.'+key,value)};
const current=(runtime.controlCenterAppearance ||= {preset:''});
export function readTheme(){try{const value=localStorage.getItem('control-center.appearance')||'system';return value.startsWith('{')?JSON.parse(value):value;}catch{return 'system';}}
export function applyTheme(value){
 if(typeof value==='string'){
  const selected=modes.has(value)?value:'system';current.preset='';applyThemeState({theme:selected,contrast:'standard'});return selected;
 }
 const selected=appearance.presets.find(item=>item.id===value?.preset);
 current.preset=selected?.id||'';
 applyThemeState({...value?.theme,theme:value?.theme?.theme||'custom',...(selected?{effective:selected.effective}:{})});
 return {preset:current.preset,theme:getCurrentThemeState()};
}
export function setTheme(value){const selected=applyTheme(value);try{localStorage.setItem('control-center.appearance',typeof selected==='string'?selected:JSON.stringify(selected));}catch{}return selected;}
applyTheme(readTheme());
document.addEventListener('neuroartan:theme-changed',()=>{
 const selected=appearance.presets.find(item=>item.id===current.preset);
 if(selected&&getCurrentThemeState().effective!==selected.effective)applyThemeState({effective:selected.effective});
});
export function mountThemeControls(container,onChange){
 const root=document.documentElement;
 const inline=root.style.getPropertyValue('--color-primary1');
 root.style.removeProperty('--color-primary1');
 const base=runtime.controlCenterBrandPrimary ||= getComputedStyle(root).getPropertyValue('--color-primary1').trim();
 if(inline)root.style.setProperty('--color-primary1',inline);
 const selection=()=>current.preset||getCurrentThemeState().theme;
 const sync=()=>{
  container.querySelectorAll('[name=appearance]').forEach(input=>input.checked=input.value===selection());
  container.querySelector('[data-custom-theme]').hidden=getCurrentThemeState().theme!=='custom';
  container.querySelector('[name=contrast]').value=getCurrentThemeState().contrast;
  for(const input of container.querySelectorAll('[data-custom-color]'))input.value=getCurrentThemeState().tokens[input.dataset.customColor]||input.value;
 };
 for(const input of container.querySelectorAll('[name=appearance]'))input.addEventListener('change',()=>{
  if(!input.checked)return;
  const selected=appearance.presets.find(item=>item.id===input.value);
  const state=getCurrentThemeState(),fallback=appearance.presets.find(item=>item.effective===state.effective);
  const resolve=item=>resolveAppearanceTokens(item.tokens,key=>key==='--studio-brand-primary1'?base:getComputedStyle(root).getPropertyValue(key).trim());
  const value=selected?{preset:selected.id,theme:{theme:'custom',effective:selected.effective,contrast:'standard',tokens:resolve(selected)}}:input.value==='custom'?{preset:'',theme:{...state,theme:'custom',tokens:Object.values(state.tokens).every(value=>/^#[0-9a-f]{6}$/i.test(value))?state.tokens:resolve(fallback)}}:input.value;
  onChange(setTheme(value));sync();
 });
 container.querySelector('[name=contrast]').addEventListener('change',event=>{
  applyThemeState({contrast:event.target.value});const value={preset:current.preset,theme:getCurrentThemeState()};try{localStorage.setItem('control-center.appearance',JSON.stringify(value));}catch{}onChange(value);
 });
 for(const input of container.querySelectorAll('[data-custom-color]'))input.addEventListener('change',()=>{onChange(setTheme({preset:'',theme:{...getCurrentThemeState(),tokens:{...getCurrentThemeState().tokens,[input.dataset.customColor]:input.value}}}));sync();});
 sync();
}
