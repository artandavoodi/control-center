import config from '../../../../data/control-center/cv.json' with {type:'json'};
import design from '../../../../data/control-center/cv-preview.json' with {type:'json'};
const source=config.logoSource,cache=new Map();
function assetUrl(value){const url=new URL(value);if(!source.assetOrigins.includes(url.origin)||url.username||url.password||!url.pathname.startsWith('/wikipedia/commons/')||! /\.(png|jpe?g|webp)$/i.test(url.pathname))throw Error('Choose a supported Commons image.');url.search='';url.hash='';return url.href;}
export function logoSearchResults(value){
 const pages=value?.query?.pages,rows=Array.isArray(pages)?pages:Object.values(pages||{});
 return rows.sort((a,b)=>(a.index||0)-(b.index||0)).flatMap(page=>{
  const image=page.imageinfo?.[0],metadata=image?.extmetadata||{},license=String(metadata.License?.value||'').toLowerCase();if(!source.licenses.includes(license)||String(metadata.AttributionRequired?.value).toLowerCase()==='true'||typeof page.title!=='string')return [];
  try{return [{title:page.title.replace(/^File:/,'').replace(/\.[^.]+$/,'').replaceAll('_',' ').slice(0,200),url:assetUrl(image.thumburl||image.url),source:source.siteOrigin+'/wiki/'+encodeURIComponent(page.title),license:license==='cc0'?'CC0':'Public domain'}];}catch{return [];}
 }).slice(0,source.resultLimit);
}
async function boundedBytes(response,maximum){
 if(!response.ok||Number(response.headers.get('Content-Length'))>maximum)throw Error('The image service could not complete this request.');const reader=response.body?.getReader();if(!reader)throw Error('No image data was returned.');let total=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maximum){await reader.cancel();throw Error('This image is too large. Upload a smaller image instead.');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
async function request(url,{signal,fetcher,maximum}){
 const controller=new AbortController(),abort=()=>controller.abort(),timer=setTimeout(abort,15000);if(signal?.aborted)abort();signal?.addEventListener('abort',abort,{once:true});
 try{const response=await fetcher(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});return {bytes:await boundedBytes(response,maximum),type:response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()};}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export async function searchLogoImages(query,{signal,fetcher=fetch}={}){
 query=String(query||'').trim();if(query.length<2||query.length>source.queryLimit)throw Error('Enter 2 to '+source.queryLimit+' characters.');const cached=cache.get(query.toLowerCase());if(cached&&cached.until>Date.now())return cached.rows;
 const url=new URL(source.endpoint);for(const [key,value]of Object.entries({action:'query',format:'json',formatversion:'2',origin:'*',generator:'search',gsrsearch:query,gsrnamespace:'6',gsrlimit:String(Math.min(50,source.resultLimit*2)),prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:String(source.thumbnailWidth),iiextmetadatafilter:'License|LicenseShortName|AttributionRequired|Restrictions'}))url.searchParams.set(key,value);
 const result=await request(url.href,{signal,fetcher,maximum:1024*1024}),body=JSON.parse(new TextDecoder().decode(result.bytes));if(body.error)throw Error('Image search is unavailable. Try again or upload an image.');const rows=logoSearchResults(body);cache.set(query.toLowerCase(),{rows,until:Date.now()+300000});if(cache.size>20)cache.delete(cache.keys().next().value);return rows;
}
export async function fetchLogoImage(result,{signal,fetcher=fetch}={}){
 const image=await request(assetUrl(result.url),{signal,fetcher,maximum:design.logo.maxBytes});if(!['image/png','image/jpeg','image/webp'].includes(image.type))throw Error('Choose a PNG, JPEG or WebP image.');return new File([image.bytes],'logo.'+image.type.split('/')[1],{type:image.type});
}
