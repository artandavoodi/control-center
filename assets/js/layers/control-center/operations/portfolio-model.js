import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {normalizeProfileUrl} from './shared/url-field.js';
const text=(value,max)=>String(value??'').trim().slice(0,max);
export const portfolioId=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
export function portfolioUrl(value){if(!String(value??'').trim())return '';try{return normalizeProfileUrl(value);}catch{return '';}}
export function portfolioProjectLink(profileUrl,id){const base=portfolioUrl(profileUrl);if(!base||!portfolioId(id))return '';const target=new URL(base);target.searchParams.set('project',id);return target.href;}
export function normalizePortfolio(value={}){
 const result={title:text(value.title,200),summary:text(value.summary,2000),client:text(value.client,200),role:text(value.role,200),category:text(value.category,100),url:portfolioUrl(value.url),position:Math.max(0,Math.min(10000,Math.trunc(Number(value.position)||0))),tags:[],cover_file:portfolioId(value.cover_file)?value.cover_file:null,blocks:[]};
 for(const tag of Array.isArray(value.tags)?value.tags:String(value.tags||'').split(',')){const name=text(tag,config.limits.tagLength);if(name&&!result.tags.some(item=>item.toLowerCase()===name.toLowerCase()))result.tags.push(name);if(result.tags.length===config.limits.tags)break;}
 for(const row of (Array.isArray(value.blocks)?value.blocks:[]).slice(0,config.limits.blocks)){
  if(!config.blockTypes.some(type=>type.id===row?.type))continue;
  const block={id:portfolioId(row.id)?row.id:crypto.randomUUID(),type:row.type,caption:text(row.caption,config.limits.caption)};
  if(row.type==='text')block.text=text(row.text,config.limits.text);
  else if(row.type==='link')block.url=portfolioUrl(row.url);
  else if(portfolioId(row.file_id))block.file_id=row.file_id;
  result.blocks.push(block);
 }
 return result;
}
export function portfolioProfileRows(projects,{profileUrl}={}){return [...projects].sort((a,b)=>(a.content?.position||0)-(b.content?.position||0)||String(a.id).localeCompare(String(b.id))).map(project=>{const row=normalizePortfolio(project.content);return {id:project.id,title:row.title,organization:row.client,description:[row.role,row.summary||row.blocks.filter(block=>block.type==='text').map(block=>block.text).join('\n')].filter(Boolean).join('\n').slice(0,5000),url:portfolioProjectLink(profileUrl,project.id)||row.url,visible:true};});}
export function mergePortfolioRows(legacy=[],projects=[],options){const ids=new Set(projects.map(row=>row.id));return [...legacy.filter(row=>!ids.has(row.id)),...portfolioProfileRows(projects,options)];}
