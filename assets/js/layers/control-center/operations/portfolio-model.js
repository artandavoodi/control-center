import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {normalizeProfileUrl} from './shared/url-field.js';
const text=(value,max)=>String(value??'').trim().slice(0,max);
export const portfolioId=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
export function portfolioUrl(value){if(!String(value??'').trim())return '';try{return normalizeProfileUrl(value);}catch{return '';}}
export function portfolioShowcaseUrl(value){const href=portfolioUrl(value);return href&&new URL(href).protocol==='https:'?href:'';}
export function portfolioVideoSource(value){
 const href=portfolioShowcaseUrl(value);if(!href)return null;const url=new URL(href);if(url.port)return null;
 const host=url.hostname.replace(/^www\./,''),path=url.pathname;let id;
 if(['youtube.com','youtube-nocookie.com','youtu.be'].includes(host)){
  if(host==='youtu.be')id=/^\/([\w-]{11})\/?$/.exec(path)?.[1];
  else if(host==='youtube.com'&&path==='/watch'){if(url.searchParams.getAll('v').length!==1)return null;id=url.searchParams.get('v');}
  else id=(host==='youtube.com'?/^\/(?:embed|shorts)\/([\w-]{11})\/?$/:/^\/embed\/([\w-]{11})\/?$/).exec(path)?.[1];
  return id&&/^[\w-]{11}$/.test(id)?{kind:'youtube',src:'https://www.youtube-nocookie.com/embed/'+id}:null;
 }
 if(['vimeo.com','player.vimeo.com'].includes(host)){id=(host==='vimeo.com'?/^\/(\d+)\/?$/:/^\/video\/(\d+)\/?$/).exec(path)?.[1];return id?{kind:'vimeo',src:'https://player.vimeo.com/video/'+id}:null;}
 return /\.(mp4|webm)$/i.test(path)?{kind:'file',src:href}:null;
}
export function portfolioProjectLink(profileUrl,id){const base=portfolioUrl(profileUrl);if(!base||!portfolioId(id))return '';const target=new URL(base);target.searchParams.set('project',id);return target.href;}
export function normalizePortfolio(value={}){
 const result={title:text(value.title,200),summary:text(value.summary,2000),client:text(value.client,200),role:text(value.role,200),category:text(value.category,100),url:portfolioUrl(value.url),position:Math.max(0,Math.min(10000,Math.trunc(Number(value.position)||0))),layout:config.layouts.some(item=>item.id===value.layout)?value.layout:'editorial',featured:value.featured===true,year:/^[12]\d{3}$/.test(String(value.year))?String(value.year):'',cover_position:Math.max(0,Math.min(100,Math.round(Number.isFinite(Number(value.cover_position))&&value.cover_position!==null?Number(value.cover_position):50))),tags:[],cover_file:portfolioId(value.cover_file)?value.cover_file:null,blocks:[]};
 for(const tag of Array.isArray(value.tags)?value.tags:String(value.tags||'').split(',')){const name=text(tag,config.limits.tagLength);if(name&&!result.tags.some(item=>item.toLowerCase()===name.toLowerCase()))result.tags.push(name);if(result.tags.length===config.limits.tags)break;}
 for(const row of (Array.isArray(value.blocks)?value.blocks:[]).slice(0,config.limits.blocks)){
  if(!config.blockTypes.some(type=>type.id===row?.type))continue;
  const block={id:portfolioId(row.id)?row.id:crypto.randomUUID(),type:row.type,caption:text(row.caption,config.limits.caption)};
  if(['text','heading'].includes(row.type))block.text=text(row.text,row.type==='heading'?config.limits.title:config.limits.text);
  else if(row.type==='gallery'){block.layout=['grid','stack'].includes(row.layout)?row.layout:'grid';block.items=(Array.isArray(row.items)?row.items:[]).filter(item=>portfolioId(item?.file_id)).slice(0,config.limits.gallery).map(item=>({file_id:item.file_id,alt:text(item.alt,config.limits.caption),caption:text(item.caption,config.limits.caption)}));}
  else if(['video','website','application'].includes(row.type)){
   block.url=row.type==='video'?portfolioVideoSource(row.url)?.src||'':portfolioShowcaseUrl(row.url);block.title=text(row.title,config.limits.title);block.description=text(row.description,config.limits.description);if(portfolioId(row.file_id))block.file_id=row.file_id;
  }
  else if(row.type==='link')block.url=portfolioUrl(row.url);
  else if(portfolioId(row.file_id)){block.file_id=row.file_id;if(row.type==='image')block.alt=text(row.alt,config.limits.caption);}
  result.blocks.push(block);
 }
 return result;
}
export function sortPortfolioProjects(projects){return [...projects].sort((a,b)=>Number(b.content?.featured===true)-Number(a.content?.featured===true)||(a.content?.position||0)-(b.content?.position||0)||String(a.id).localeCompare(String(b.id)));}
export function portfolioProfileRows(projects,{profileUrl}={}){return sortPortfolioProjects(projects).map(project=>{const row=normalizePortfolio(project.content);return {id:project.id,title:row.title,organization:row.client,description:[row.role,row.summary||row.blocks.filter(block=>block.type==='text').map(block=>block.text).join('\n')].filter(Boolean).join('\n').slice(0,5000),url:portfolioProjectLink(profileUrl,project.id)||row.url,visible:true};});}
export function mergePortfolioRows(legacy=[],projects=[],options){const ids=new Set(projects.map(row=>row.id));return [...legacy.filter(row=>!ids.has(row.id)),...portfolioProfileRows(projects,options)];}
