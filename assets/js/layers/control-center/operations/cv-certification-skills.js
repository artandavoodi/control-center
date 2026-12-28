import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {createTagField} from './shared/tag-field.js';

export function certificationSkillNames(values){return [...new Map((Array.isArray(values)?values:[]).filter(value=>typeof value==='string').map(value=>value.trim().slice(0,100)).filter(Boolean).map(value=>[value.toLocaleLowerCase(),value])).values()].slice(0,50);}
export function synchronizeCertificationSkills(value){
 const certificates=Array.isArray(value.certifications)?value.certifications:[],skills=(Array.isArray(value.skills)?value.skills:typeof value.skills==='string'?value.skills.split(/[\n,]+/).filter(item=>item.trim()).map(title=>({title})):[]).map(row=>({...row,certification_sources:[]}));
 for(const certificate of certificates){if(!certificate?.id)continue;for(const title of certificationSkillNames(certificate.learned_skills)){let skill=skills.find(row=>String(row.title||'').trim().toLocaleLowerCase()===title.toLocaleLowerCase());if(!skill){if(skills.length>=100)continue;skill={title,certification_sources:[]};skills.push(skill);}skill.certification_sources.push(certificate.id);}}
 return {...value,skills};
}
export function certificationSources(cv,row){return row.show_sources===false?[]:(cv.certifications||[]).filter(certificate=>certificate.visible!==false&&(row.certification_sources||[]).includes(certificate.id)).map(certificate=>certificate.title||certificate.organization).filter(Boolean);}
export function bindCertificationSkills({entry,value,changed,ensureSkill}){
 const tags=createTagField({document:entry.ownerDocument,label:config.certificationSkills.label,placeholder:config.certificationSkills.placeholder,maxLength:100,initial:value.learned_skills,normalize:certificationSkillNames,onChange:changed,onAdd:ensureSkill,suggestions:()=>[...entry.closest('form').querySelectorAll('[data-cv-rows=skills] [data-cv-field=title]')].map(row=>row.value)});tags.field.className='control-center-certification-skills';entry.querySelector('textarea').closest('label').after(tags.field);entry.readLearnedSkills=tags.read;
 entry.replaceLearnedSkill=(previous,next)=>tags.set(tags.read().flatMap(name=>name.toLowerCase()===previous.toLowerCase()?(next?[next]:[]):[name]));
}
