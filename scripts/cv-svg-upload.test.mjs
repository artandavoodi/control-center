import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium,webkit} from '@playwright/test';

const fallback='<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="28mm" height="3.8mm" viewBox="0 0 28 3.8" inkscape:version="1.4"><g style="fill:#917c6f"><path d="M1 1H24V3H1Z"/></g></svg>';
const original=process.env.CV_SVG_FIXTURE?await readFile(process.env.CV_SVG_FIXTURE,'utf8'):fallback;
let server,script;
before(async()=>{
 const result=await build({stdin:{resolveDir:new URL('../',import.meta.url).pathname,contents:"import * as assets from './assets/js/layers/control-center/operations/cv-asset-library.js';import * as codec from './assets/js/layers/control-center/operations/cv-asset-codec.js';import {createCvAssetFixture} from './scripts/cv-asset-fixture.mjs';window.svgUpload={...assets,...codec,createCvAssetFixture};"},bundle:true,format:'iife',platform:'browser',write:false});
 script=result.outputFiles[0].text;server=createServer((request,response)=>response.end('<!doctype html><div id="fixture"></div>'));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
});
after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));});

for(const [name,engine]of [['chromium',chromium],['webkit',webkit]]){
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
