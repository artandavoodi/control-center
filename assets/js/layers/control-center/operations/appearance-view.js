import source from './shared/appearance.html.js';
import {prepareAppearanceMarkup} from './shared/appearance-markup.js';
import appearance from '../../../../data/control-center/appearance.json' with {type:'json'};
import settings from '../../../../data/control-center/settings.json' with {type:'json'};
export function renderAppearance(pane,{icon,e}){
 pane.innerHTML=`<section class="studio-partnership-themes"><h2 class="home-platform-theme__section-title">${e(appearance.title)}</h2><div class="studio-hero-actions">${appearance.presets.map(item=>`<button type="button" class="ui-button" data-appearance-mode="${item.id}" aria-pressed="false">${icon(settings.presets[item.id])}<span>${e(item.label)}</span></button>`).join('')}</div></section>${prepareAppearanceMarkup(source,'/registry/icons/public/assets')}<p role="status" data-appearance-status></p>`;
 // Staff workspace colors do not expose artist-canvas effects or unsupported modes.
 pane.querySelector('#home-platform-theme-effects-title')?.closest('section').remove();
 pane.querySelector('[data-theme-option=company]')?.remove();
 for(const [attribute,key] of [['data-theme-option','appearanceMode'],['data-theme-contrast-option','appearanceContrast'],['data-theme-token','customColor']]){
  for(const node of pane.querySelectorAll('['+attribute+']')){node.dataset[key]=node.getAttribute(attribute);node.removeAttribute(attribute);}
 }
 for(const button of pane.querySelectorAll('[data-home-platform-theme-section-toggle]'))button.onclick=()=>{
  const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));button.closest('section').dataset.homePlatformThemeSectionCollapsed=String(!open);
 };
}
