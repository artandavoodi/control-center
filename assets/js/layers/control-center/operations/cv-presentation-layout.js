import config from '../../../../data/control-center/cv.json' with {type:'json'};

export function profileSkillsLayout(presentation={}){
 const field=config.skillsLayout.selects.find(field=>field.id==='skillsDisplay');
 return {display:field.options.some(option=>option.id===presentation.skillsDisplay)?presentation.skillsDisplay:field.default,ratings:typeof presentation.showSkillRatings==='boolean'?presentation.showSkillRatings:config.skillsLayout.effects.find(field=>field.id==='showSkillRatings').default};
}

export function profileEntryLogoAnchor(row,nameLogo=''){
 return !row.organization||!row.title||row.identity_inline||Boolean(row.name_as_logo&&!nameLogo&&row.name_logo_target==='title')?'title':'organization';
}

export function profileLogoScale(presentation,role){
 if(!config.logoRoles.some(item=>item.id===role))return 1;
 const field=config.presentation.scales.find(item=>item.id===role+'LogoScale');
 if(!field)return 1;
 const value=Number.isFinite(presentation?.[field.id])?presentation[field.id]:field.default;
 return Math.min(field.max,Math.max(field.min,value))/100;
}
export function applyProfileLayoutVariables(node,presentation){
 for(const field of config.presentation.scales){
  if(!field.css)continue;
  if(!Number.isFinite(presentation[field.id])){node.style.removeProperty(field.css);continue;}
  node.style.setProperty(field.css,field.measurement==='distance'?presentation[field.id]+'px':presentation[field.id]/100);
 }
 node.dataset.linkInteraction=presentation.linkInteraction||'tooltip';
 node.dataset.meterView=presentation.meterView||'default';
}

// Renderers call this only for intentional profile, document, and career anchors.
// Generic buttons and unrelated links must not participate in this preference.
export function profileLinkAttributes(presentation,tooltip,e,label=tooltip){
 return presentation?.linkInteraction==='opacity'?' data-profile-link-interaction="opacity"':` data-profile-link-interaction="tooltip" data-label="${e(presentation?.tooltipContent==='label'?label:tooltip)}" data-tooltip-position="top"`;
}
export function profileLinkTooltipClass(presentation){return presentation?.linkInteraction==='opacity'?'':'ui-hover-tooltip';}
