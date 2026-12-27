import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium,webkit} from '@playwright/test';
import {resolve} from 'node:path';
import {PDFDocument,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';

const fallback='<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="28mm" height="3.8mm" viewBox="0 0 28 3.8" inkscape:version="1.4"><g style="fill:#917c6f"><path d="M1 1H24V3H1Z"/></g></svg>';
const original=process.env.CV_SVG_FIXTURE?await readFile(process.env.CV_SVG_FIXTURE,'utf8'):fallback;
let server,script;
before(async()=>{
 const result=await build({stdin:{resolveDir:new URL('../',import.meta.url).pathname,contents:"import * as assets from './assets/js/layers/control-center/operations/cv-asset-library.js';import * as codec from './assets/js/layers/control-center/operations/cv-asset-codec.js';import {logoSvg} from './assets/js/layers/control-center/operations/shared/logo-asset.js';import {embedVectorLogo} from './assets/js/layers/control-center/operations/cv-pdf-vector.js';import {PDFDocument} from 'pdf-lib';import {createCvAssetFixture} from './scripts/cv-asset-fixture.mjs';window.svgUpload={...assets,...codec,logoSvg,embedVectorLogo,PDFDocument,createCvAssetFixture};"},bundle:true,format:'iife',platform:'browser',write:false,plugins:[{name:'canonical-svg-owner',setup(b){if(process.env.CV_SVG_OWNER_MODULE)b.onResolve({filter:/(?:^|\/)logo-asset\.js$/},()=>({path:resolve(process.env.CV_SVG_OWNER_MODULE)}));}}]});
 script=result.outputFiles[0].text;server=createServer((request,response)=>response.end('<!doctype html><div id="fixture"></div>'));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
});
after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));});

const iccFallback='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 80 4"><defs><color-profile name="Adobe-RGB-1998" xlink:href="file:///System/Library/ColorSync/Profiles/AdobeRGB1998.icc" id="color-profile1"/><color-profile name="Generic-Lab-Profile" xlink:href="file:///System/Library/ColorSync/Profiles/Generic%20Lab%20Profile.icc" id="color-profile2"/><color-profile name="SMPTE-RP-431-2-2007-DCI-P3" xlink:href="file:///System/Library/ColorSync/Profiles/DCI(P3)%20RGB.icc" id="color-profile3"/></defs>'+Array.from({length:12},(_,i)=>'<path style="fill:#ffffff;stroke:none" d="M'+(i*6+1)+' 1h4v2h-4Z"/>').join('')+'</svg>';
const iccOriginal=process.env.CV_SVG_ICC_FIXTURE?await readFile(process.env.CV_SVG_ICC_FIXTURE,'utf8'):iccFallback;
for(const [name,engine]of [['chromium',chromium],['webkit',webkit]])test(name+': unused ICC declarations never fetch; original bytes and twelve vector paths survive',async()=>{
 const browser=await engine.launch({headless:true});
 try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
  const requests=[];page.on('request',request=>{if(/^(?:https?|file):/i.test(request.url()))requests.push(request.url());});await page.route(/^(?:https?|file):/i,route=>route.abort());
  const result=await page.evaluate(async source=>{
   const a=window.svgUpload,file=new File([source],'Artanrecords-workmark.svg',{type:'image/svg+xml'}),f=a.createCvAssetFixture(document.querySelector('#fixture'));
   const row=await a.retainPrivateAsset(f.context,file,'icons'),stored=f.objects.get('control-center-cv-files/'+f.user.id+'/'+row.id),data=await a.sourceLogoData(file),derived=a.svgText(data);
   const parse=text=>new DOMParser().parseFromString(text,'image/svg+xml'),before=parse(source),after=parse(derived);
   const paths=doc=>[...doc.querySelectorAll('path')].map(path=>path.getAttribute('d'));
   const image=new Image();image.src=data;await image.decode();
   const pdf=await a.PDFDocument.create(),vector=await a.embedVectorLogo(pdf,data);pdf.addPage([320,40]).drawPage(vector,{width:320,height:16});
   return {original:await stored.text(),hash:await a.assetContentHash(stored),expectedHash:await a.assetContentHash(file),profiles:before.querySelectorAll('color-profile').length,before:paths(before),after:paths(after),fills:[...after.querySelectorAll('path')].map(path=>path.getAttribute('fill')),derived,rows:f.rows.length,uploads:f.counts.uploads,width:image.naturalWidth,pdf:[...await pdf.save()]};
  },iccOriginal);
  assert.equal(result.profiles,3);assert.equal(result.before.length,12);assert.deepEqual(result.after,result.before);assert.ok(result.width>0);
  assert.equal(result.original,iccOriginal);assert.equal(result.hash,result.expectedHash);assert.equal(result.rows,1);assert.equal(result.uploads,1);
  assert.doesNotMatch(result.derived,/color-profile|file:|\/System\/Library|\.icc|xlink:href/i);assert.ok(result.fills.every(fill=>/^(?:#fff(?:fff)?|rgb\(255, 255, 255\))$/i.test(fill)));
  const pdf=await PDFDocument.load(Uint8Array.from(result.pdf));let images=0,forms=0,streams='';
  for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){const subtype=object.dict.get(PDFName.of('Subtype'));if(subtype===PDFName.of('Image'))images++;if(subtype===PDFName.of('Form'))forms++;streams+=new TextDecoder().decode(decodePDFRawStream(object).decode());}
  assert.equal(images,0);assert.ok(forms>0);assert.match(streams,/\b(?:m|l|re)\b/);assert.deepEqual(requests,[]);
 }finally{await browser.close();}
});

for(const [name,engine]of [['chromium',chromium],['webkit',webkit]]){
 test(name+': invisible SVG page and opaque artwork have distinct actionable errors without changing the source',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const result=await page.evaluate(async()=>{
    const a=window.svgUpload,sources=[['Outside-page.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect x="20" y="20" width="5" height="5"/></svg>'],['Hidden.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><style>.hidden{display:none}</style><rect class="hidden" width="5" height="5"/></svg>'],['Opaque.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>']],results=[];
    for(const [name,text]of sources){const file=new File([text],name,{type:'image/svg+xml'});let error='';try{await a.safeLogoFile(file);}catch(e){error=e.message;}results.push({error,unchanged:await file.text()===text});}
    const canvas=document.createElement('canvas');canvas.width=canvas.height=10;canvas.getContext('2d').fillRect(0,0,10,10);const png=await(await fetch(canvas.toDataURL())).blob();let error='';try{await a.safeLogoFile(new File([png],'Opaque.png',{type:'image/png'}));}catch(e){error=e.message;}results.push({error,unchanged:true});return results;
   });
   for(const item of result)assert.equal(item.unchanged,true);
   for(const item of result.slice(0,2))assert.equal(item.error,'This SVG has no visible artwork inside its page. Resize the page to your artwork and export it again.');
   for(const item of result.slice(2))assert.equal(item.error,'Use a logo with a transparent background.');
  }finally{await browser.close();}
 });
 test(name+': class styles preserve specificity, order, inline paint, inheritance and gradient stops',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const source='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 60"><style type="text/css"><![CDATA[path{fill:#ff0000}.tone,.other{fill:#0000ff;stroke:#654321}#winner{fill:#00ff00}.tone{fill:#ffff00}.parent{fill:#123456}.gradient{fill:url(#paint)}stop{stop-color:#ff0000}.lastStop{stop-color:#0000ff}]]></style><style>.tone{fill:#ff00ff}.other{fill:#abcdef}</style><defs><linearGradient id="paint"><stop id="firstStop"/><stop id="lastStop" class="lastStop" offset="1"/></linearGradient></defs><g class="parent"><circle id="inherited" cx="12" cy="12" r="8"/><path id="order" class="tone" fill="#000000" d="M25 4H45V24H25Z"/><path id="winner" class="tone" d="M50 4H70V24H50Z"/><path id="inline" class="tone" style="fill:#00ffff;stroke:none" d="M75 4H95V24H75Z"/><path id="comma" class="other" d="M100 4H120V24H100Z"/><rect id="gradient" class="gradient" x="4" y="32" width="145" height="20"/></g></svg>';
   const result=await page.evaluate(async source=>{
    const a=window.svgUpload,clean=await a.logoSvg(source).text(),ids=['inherited','order','winner','inline','comma','gradient','firstStop','lastStop'];
    const computed=text=>{
     const frame=document.createElement('iframe');document.body.append(frame);const doc=frame.contentDocument;doc.body.append(doc.importNode(new DOMParser().parseFromString(text,'image/svg+xml').documentElement,true));
     const result=ids.map(id=>{const style=frame.contentWindow.getComputedStyle(doc.getElementById(id));return {fill:style.fill,stroke:style.stroke,stop:style.stopColor};});frame.remove();return result;
    };
    const pixels=async text=>{const url=URL.createObjectURL(new Blob([text],{type:'image/svg+xml'}));try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=160;canvas.height=60;const context=canvas.getContext('2d');context.drawImage(image,0,0,160,60);return [...context.getImageData(0,0,160,60).data];}finally{URL.revokeObjectURL(url);}};
    const f=a.createCvAssetFixture(document.querySelector('#fixture')),file=new File([source],'Adobe.svg',{type:'image/svg+xml'}),row=await a.retainPrivateAsset(f.context,file,'icons'),object=f.objects.get('control-center-cv-files/'+f.user.id+'/'+row.id);
    return {clean,before:computed(source),after:computed(clean),samePixels:JSON.stringify(await pixels(source))===JSON.stringify(await pixels(clean)),original:await object.text(),hash:await a.assetContentHash(object),expectedHash:await a.assetContentHash(file),rows:f.rows.length,uploads:f.counts.uploads};
   },source);
   assert.deepEqual(result.after,result.before);assert.equal(result.samePixels,true);
   assert.deepEqual(result.after.slice(0,5).map(style=>style.fill),['rgb(18, 52, 86)','rgb(255, 0, 255)','rgb(0, 255, 0)','rgb(0, 255, 255)','rgb(171, 205, 239)']);
   assert.equal(result.after[6].stop,'rgb(255, 0, 0)');assert.equal(result.after[7].stop,'rgb(0, 0, 255)');
   assert.doesNotMatch(result.clean,/<style\b|\s(?:class|style)=/);assert.match(result.clean,/linearGradient/);
   assert.equal(result.original,source);assert.equal(result.hash,result.expectedHash);assert.equal(result.rows,1);assert.equal(result.uploads,1);
  }finally{await browser.close();}
 });
 test(name+': class-style vector PDF contains paths and gradient shading, never image objects',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const bytes=await page.evaluate(async()=>{const a=window.svgUpload,source='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><style>.st0{fill:url(#paint)}.first{stop-color:#ff0000}.last{stop-color:#0000ff}</style><defs><linearGradient id="paint"><stop class="first"/><stop class="last" offset="1"/></linearGradient></defs><path class="st0" d="M4 4H110V32H4Z"/></svg>',pdf=await a.PDFDocument.create(),data=await a.sourceLogoData(new File([source],'Adobe.svg',{type:'image/svg+xml'})),vector=await a.embedVectorLogo(pdf,data);pdf.addPage([120,40]).drawPage(vector);return [...await pdf.save()];});
   const pdf=await PDFDocument.load(Uint8Array.from(bytes));let images=0,forms=0,streams='';
   for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){const subtype=object.dict.get(PDFName.of('Subtype'));if(subtype===PDFName.of('Image'))images++;if(subtype===PDFName.of('Form'))forms++;streams+=new TextDecoder().decode(decodePDFRawStream(object).decode());}
   assert.equal(images,0);assert.ok(forms>0);assert.match(streams,/\/Sh\d+ scn/);assert.match(streams,/\b(?:m|l|re)\b/);
  }finally{await browser.close();}
 });
 test(name+': stylesheet parsing rejects unsafe, unsupported and malformed CSS before any write',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const styles=['@import "https://example.test/x.css";','@media screen{path{fill:red}}','@font-face{font-family:x;src:url(https://example.test/font)}','@\\69mport "https://example.test/x.css";','.st0{fill:u\\72l(https://example.test/x)}','.st0{fill:url(https://example.test/x)}','.st0{fill:url(data:image/png;base64,AAAA)}','.st0{fill:var(--paint)}','.st0{fill:expression(alert(1))}','.st0{fill:red!important}','path:hover{fill:red}','g path{fill:red}','path.st0{fill:red}','[id=x]{fill:red}','*{fill:red}','.st0{filter:url(#paint)}','.st0{background-image:url(https://example.test/x)}','.st0{fill:red;garbage}','.st0{fill:red}trailing','.st0{fill:not-a-color}','.st0{fill:revert}','.st0{fill:rgb(1,2,3);stroke:url(#g) url(https://example.test/x)}','.st0{fill:red/*comment*/}','.st0{fill:calc(1)}'];
   const bodies=styles.map(css=>'<style>'+css+'</style><path class="st0" d="M1 1H5V5H1Z"/>');
   bodies.push('<style onload="alert(1)">path{fill:red}</style><path d="M1 1H5V5H1Z"/>','<style><script>alert(1)</script></style><path d="M1 1H5V5H1Z"/>','<script>alert(1)</script><path d="M1 1H5V5H1Z"/>','<image href="data:image/png;base64,AAAA"/>','<image href="https://example.test/x.png"/>','<path onload="alert(1)" d="M1 1H5V5H1Z"/>','<path style="fill:red!important" d="M1 1H5V5H1Z"/>','<use href="#shape"/>','<foreignObject/>');
   const sources=bodies.map(body=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'+body+'</svg>');
   sources.push('<!DOCTYPE svg [<!ENTITY x "red">]><svg xmlns="http://www.w3.org/2000/svg"><style>path{fill:&x;}</style><path d="M1 1H5V5H1Z"/></svg>','<?xml-stylesheet href="https://example.test/x.css"?><svg xmlns="http://www.w3.org/2000/svg"><path d="M1 1H5V5H1Z"/></svg>');
   const result=await page.evaluate(async sources=>{const a=window.svgUpload,results=[];for(const source of sources){const f=a.createCvAssetFixture(document.querySelector('#fixture'));let error='';try{await a.retainPrivateAsset(f.context,new File([source],'Unsafe.svg',{type:'image/svg+xml'}),'icons');}catch(e){error=e.message;}results.push({error,uploads:f.counts.uploads,rows:f.rows.length});}return results;},sources);
   for(let index=0;index<result.length;index++){assert.ok(result[index].error,'rejected case '+index+': '+sources[index]);assert.equal(result[index].uploads,0);assert.equal(result[index].rows,0);}
  }finally{await browser.close();}
 });
 test(name+': stylesheet selector, declaration, expansion and artwork bounds fail closed',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const result=await page.evaluate(()=>{
    const cases=[Array.from({length:1025},(_,i)=>'.c'+i).join(',')+'{fill:red}', '.st0{'+'fill:red;'.repeat(4097)+'}',Array.from({length:20},(_,i)=>'.c'+i).join(',')+'{'+'fill:red;'.repeat(1000)+'}'];
    return [...cases.map(css=>'<style>'+css+'</style>'),'<g/>'.repeat(10001)].map(body=>{try{window.svgUpload.logoSvg('<svg xmlns="http://www.w3.org/2000/svg">'+body+'<path d="M1 1H5V5H1Z"/></svg>');return false;}catch{return true;}});
   });assert.deepEqual(result,[true,true,true,true]);
  }finally{await browser.close();}
 });
 test(name+': merged icons and logos reuse one original without changing its stored classification',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const result=await page.evaluate(async text=>{
    const a=window.svgUpload,file=new File([text],'typo-artan.svg',{type:'image/svg+xml'}),host=document.querySelector('#fixture'),reused=[];
    for(const originalKind of ['logos','icons']){
     const f=a.createCvAssetFixture(host),row={id:crypto.randomUUID(),account_id:f.user.id,filename:file.name,asset_kind:originalKind,mime_type:file.type,byte_size:file.size,revision:1,content_sha256:await a.assetContentHash(file)};
     f.rows.push(row);f.objects.set('control-center-cv-files/'+f.user.id+'/'+row.id,file);
     const saved=await a.retainPrivateAsset(f.context,file,originalKind==='logos'?'icons':'logos');
     reused.push({same:saved.id===row.id,kind:row.asset_kind,originalKind,rows:f.rows.length,uploads:f.counts.uploads,reclassified:f.counts.reclassified});
    }
    const parallel=a.createCvAssetFixture(host),[logo,icon]=await Promise.all([a.retainPrivateAsset(parallel.context,file,'logos'),a.retainPrivateAsset(parallel.context,file,'icons')]);
    return {reused,parallel:{same:logo.id===icon.id,rows:parallel.rows.length,uploads:parallel.counts.uploads,reclassified:parallel.counts.reclassified}};
   },original);
   for(const row of result.reused)assert.deepEqual(row,{same:true,kind:row.originalKind,originalKind:row.originalKind,rows:1,uploads:0,reclassified:0});
   assert.deepEqual(result.parallel,{same:true,rows:1,uploads:1,reclassified:0});
  }finally{await browser.close();}
 });
 test(name+': validated SVG survives unfinished legacy rows and restores only its exact missing original',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const result=await page.evaluate(async text=>{
    const a=window.svgUpload,file=new File([text],'typo-artan.svg',{type:'image/svg+xml'}),host=document.querySelector('#fixture'),results={};
    const make=()=>a.createCvAssetFixture(host);
    const pending=(f,hash=null)=>({id:crypto.randomUUID(),account_id:f.user.id,filename:file.name,asset_kind:'logos',mime_type:file.type,byte_size:file.size,revision:1,content_sha256:hash});
    const clean=make(),first=await a.retainPrivateAsset(clean.context,file,'logos');
    results.clean={rows:clean.rows.length,uploads:clean.counts.uploads,exact:await clean.objects.get('control-center-cv-files/'+clean.user.id+'/'+first.id).text()===text,safe:(await a.sourceLogoData(file)).startsWith('data:image/svg+xml;base64,')};
    const legacy=make();legacy.rows.push(pending(legacy));
    const added=await a.retainPrivateAsset(legacy.context,file,'logos');
    results.legacy={rows:legacy.rows.length,uploads:legacy.counts.uploads,oldRetained:legacy.rows[0].id!==added.id,exact:await legacy.objects.get('control-center-cv-files/'+legacy.user.id+'/'+added.id).text()===text};
    const coded=make();coded.rows.push(pending(coded));const codedStorage=coded.client.storage.from;let codedReads=0;
    coded.client.storage.from=bucket=>{const storage=codedStorage(bucket);return {...storage,download:async path=>++codedReads===1?{error:{statusCode:'400',code:'NoSuchKey'}}:storage.download(path)};};
    await a.retainPrivateAsset(coded.context,file,'logos');results.coded={rows:coded.rows.length,uploads:coded.counts.uploads};
    const exact=make(),row=pending(exact,await a.assetContentHash(file));exact.rows.push(row);
    const upload=exact.client.storage.from;let options;
    exact.client.storage.from=bucket=>{const storage=upload(bucket),send=storage.upload;storage.upload=async(path,blob,value)=>{options={path,contentType:value.contentType,upsert:value.upsert,size:blob.size};return send(path,blob,value);};return storage;};
    const restored=await a.retainPrivateAsset(exact.context,file,'logos');await a.retainPrivateAsset(exact.context,file,'logos');
    results.restored={same:restored.id===row.id,rows:exact.rows.length,uploads:exact.counts.uploads,options,expectedPath:exact.user.id+'/'+row.id,exact:await exact.objects.get('control-center-cv-files/'+exact.user.id+'/'+row.id).text()===text};
    const failures=[];
    for(const statusCode of ['401','403','500']){
     const f=make();f.rows.push(pending(f));const storage=f.client.storage.from;f.client.storage.from=bucket=>({...storage(bucket),download:async()=>({error:{statusCode}})});
     let error;try{await a.retainPrivateAsset(f.context,file,'logos');}catch(e){error=e.message;}
     failures.push({statusCode,error,uploads:f.counts.uploads,rows:f.rows.length});
    }
    results.failures=failures;
    const recovery=[];
    for(const outcome of ['same','different','unavailable']){
     const f=make(),row=pending(f,await a.assetContentHash(file));f.rows.push(row);const from=f.client.storage.from;let reads=0;
     f.client.storage.from=bucket=>({...from(bucket),upload:async()=>({error:{statusCode:409}}),download:async()=>++reads===1||outcome==='unavailable'?{error:{statusCode:404}}:{data:outcome==='same'?file:new Blob(['different original'])}});
     let saved,error;try{saved=await a.retainPrivateAsset(f.context,file,'logos');}catch(e){error=e.message;}
     recovery.push({outcome,saved:saved?.id===row.id,error,rows:f.rows.length,uploads:f.counts.uploads});
    }
    results.recovery=recovery;
    const forbidden=make();forbidden.rows.push(pending(forbidden,await a.assetContentHash(file)));const from=forbidden.client.storage.from;
    forbidden.client.storage.from=bucket=>({...from(bucket),download:async()=>({error:{statusCode:403}})});
    try{await a.retainPrivateAsset(forbidden.context,file,'logos');}catch(e){results.forbidden={error:e.message,uploads:forbidden.counts.uploads};}
    const mismatch=make(),bad=pending(mismatch,await a.assetContentHash(file));bad.byte_size++;mismatch.rows.push(bad);
    try{await a.retainPrivateAsset(mismatch.context,file,'logos');}catch(e){results.mismatch={error:e.message,uploads:mismatch.counts.uploads};}
    return results;
   },original);
   assert.deepEqual(result.clean,{rows:1,uploads:1,exact:true,safe:true});
   assert.deepEqual(result.legacy,{rows:2,uploads:1,oldRetained:true,exact:true});
   assert.deepEqual(result.coded,{rows:2,uploads:1});
   assert.equal(result.restored.same,true);assert.equal(result.restored.rows,1);assert.equal(result.restored.uploads,1);assert.equal(result.restored.exact,true);
   assert.deepEqual(result.restored.options,{path:result.restored.expectedPath,contentType:'image/svg+xml',upsert:false,size:Buffer.byteLength(original)});
   for(const failure of result.failures){assert.match(failure.error,/existing original could not be checked/);assert.equal(failure.uploads,0);assert.equal(failure.rows,1);}
   for(const recovery of result.recovery){assert.equal(recovery.rows,1);assert.equal(recovery.uploads,0);if(recovery.outcome==='same')assert.equal(recovery.saved,true);else assert.match(recovery.error,/could not be restored/);}
   assert.match(result.forbidden.error,/saved original could not be checked/);assert.equal(result.forbidden.uploads,0);
   assert.match(result.mismatch.error,/metadata does not match/);assert.equal(result.mismatch.uploads,0);
  }finally{await browser.close();}
 });
 test(name+': SVG recovery never bypasses active-content validation or an account change',async()=>{
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.addScriptTag({content:script});
   const result=await page.evaluate(async text=>{
    const a=window.svgUpload,host=document.querySelector('#fixture'),unsafe=[];
    for(const body of ['<script>alert(1)</script>','<image href="https://example.test/track.png"/>','<path onload="alert(1)" d="M0 0H2V2Z"/>','<path fill="url(https://example.test/x)" d="M0 0H2V2Z"/>','<foreignObject/>','<path style="fill:u\\72l(https://example.test/x)" d="M0 0H2V2Z"/>']){
     const f=a.createCvAssetFixture(host);let rejected=false;try{await a.retainPrivateAsset(f.context,new File(['<svg xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'],'unsafe.svg',{type:'image/svg+xml'}),'logos');}catch{rejected=true;}
     unsafe.push({rejected,uploads:f.counts.uploads,rows:f.rows.length});
    }
    const f=a.createCvAssetFixture(host),file=new File([text],'typo-artan.svg',{type:'image/svg+xml'});
    f.rows.push({id:crypto.randomUUID(),account_id:f.user.id,filename:file.name,asset_kind:'logos',mime_type:file.type,byte_size:file.size,revision:1,content_sha256:await a.assetContentHash(file)});
    const storage=f.client.storage.from;f.client.storage.from=bucket=>({...storage(bucket),download:async()=>{f.session.user={id:'another-account'};return {error:{statusCode:'404'}};}});
    let error;try{await a.retainPrivateAsset(f.context,file,'logos');}catch(e){error=e.message;}
    return {unsafe,changed:{error,uploads:f.counts.uploads,rows:f.rows.length}};
   },original);
   assert.equal(result.unsafe.length,6);for(const item of result.unsafe)assert.deepEqual(item,{rejected:true,uploads:0,rows:0});
   assert.match(result.changed.error,/account changed/);assert.equal(result.changed.uploads,0);assert.equal(result.changed.rows,1);
  }finally{await browser.close();}
 });
}
