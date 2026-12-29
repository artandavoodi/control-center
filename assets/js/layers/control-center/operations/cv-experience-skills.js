import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {createTagField} from './shared/tag-field.js';

const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function experienceSkillIds(values){return [...new Set((Array.isArray(values)?values:[]).filter(id=>typeof id==='string'&&uuid.test(id)).map(id=>id.toLowerCase()))].slice(0,100);}
export function appliedSkillNames(cv,row,{presentation=cv.publicPresentation||cv.presentation||{}}={}){
 if(row.visible===false||presentation.hiddenSections?.includes('skills')||presentation.hiddenSections?.includes('experience'))return [];
 const skills=new Map((cv.skills||[]).filter(skill=>skill.visible!==false&&uuid.test(skill.id||'')&&skill.title).map(skill=>[skill.id.toLowerCase(),skill.title]));
 return experienceSkillIds(row.skill_ids).map(id=>skills.get(id)).filter(Boolean);
}
export function appliedSkillsMarkup(names,e){return names.length?`<div class="control-center-action-row" data-experience-skills>${names.map(name=>`<span class="control-center-skill-tag">${e(name)}</span>`).join('')}</div>`:'';}
export function bindExperienceSkills({entry,value,changed}){
 const form=entry.closest('form'),choices=()=>[...form.querySelectorAll('[data-cv-rows=skills] > [data-cv-row]')].map(row=>({id:row.dataset.entryId.toLowerCase(),label:row.querySelector('[data-cv-field=title]').value.trim()})).filter(row=>uuid.test(row.id)&&row.label);
 const tags=createTagField({document:entry.ownerDocument,...config.experienceSkills,initial:value.skill_ids,normalize:experienceSkillIds,onChange:changed,choices});
 tags.field.className='control-center-certification-skills';entry.querySelector('textarea').closest('label').after(tags.field);entry.readAppliedSkills=tags.read;entry.refreshAppliedSkills=tags.refresh;
}
