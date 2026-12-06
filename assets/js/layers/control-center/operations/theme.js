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
 const resolve=item=>resolveAppearanceTokens(item.tokens,key=>key==='--studio-brand-primary1'?base:getComputedStyle(root).getPropertyValue(key).trim());
 const persist=value=>{onChange(setTheme(value));sync();};
 const sync=()=>{
  const state=getCurrentThemeState();
  for(const button of container.querySelectorAll('[data-appearance-mode]'))button.setAttribute('aria-pressed',String(appearance.presets.some(item=>item.id===button.dataset.appearanceMode)?button.dataset.appearanceMode===current.preset:button.dataset.appearanceMode===state.theme));
  for(const button of container.querySelectorAll('[data-appearance-contrast]'))button.setAttribute('aria-pressed',String(button.dataset.appearanceContrast===state.contrast));
  container.querySelector('.home-platform-theme').dataset.activeTheme=state.theme;
  const palette=container.querySelector('[data-home-platform-theme-palette-select]');palette.disabled=state.theme!=='custom';palette.value=state.palette;container.querySelector('[data-home-platform-dropdown-value=palette]').textContent=palette.selectedOptions[0]?.textContent||'';
  for(const input of container.querySelectorAll('[data-custom-color]'))input.value=state.tokens[input.dataset.customColor]||input.value;
 };
 for(const button of container.querySelectorAll('[data-appearance-mode]'))button.addEventListener('click',()=>{
  const mode=button.dataset.appearanceMode,selected=appearance.presets.find(item=>item.id===mode);
  const state=getCurrentThemeState(),fallback=appearance.presets.find(item=>item.effective===state.effective);
  persist(selected?{preset:selected.id,theme:{theme:'custom',effective:selected.effective,contrast:'standard',tokens:resolve(selected)}}:mode==='custom'?{preset:'',theme:{...state,theme:'custom',tokens:Object.values(state.tokens).every(value=>/^#[0-9a-f]{6}$/i.test(value))?state.tokens:resolve(fallback)}}:mode);
 });
 for(const button of container.querySelectorAll('[data-appearance-contrast]'))button.onclick=()=>persist({preset:current.preset,theme:{...getCurrentThemeState(),contrast:button.dataset.appearanceContrast}});
 container.querySelector('[data-home-platform-theme-palette-select]').onchange=event=>{const selected=appearance.presets.find(item=>item.id===appearance.palettes[event.target.value]);if(selected)persist({preset:'',theme:{...getCurrentThemeState(),theme:'custom',effective:selected.effective,palette:event.target.value,tokens:resolve(selected)}});};
 for(const input of container.querySelectorAll('[data-custom-color]'))input.addEventListener('change',()=>persist({preset:'',theme:{...getCurrentThemeState(),tokens:{...getCurrentThemeState().tokens,[input.dataset.customColor]:input.value}}}));
 sync();
}
