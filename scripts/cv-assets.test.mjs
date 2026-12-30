import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';
import {PDFDocument,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';
import config from '../assets/data/control-center/cv.json' with {type:'json'};
import {execFileSync} from 'node:child_process';
import {relative} from 'node:path';

let server,browser,page;
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs><path fill="url(#g)" d="M0 0H200V60H0Z"/></svg>';
before(async()=>{
 const root=new URL('../',import.meta.url).pathname,base='./assets/js/layers/control-center/operations/';
 const bundle=await build({stdin:{contents:`import * as codec from '${base}cv-asset-codec.js';import * as library from '${base}cv-asset-library.js';import * as logos from '${base}cv-logo.js';import * as brands from '${base}cv-brand-assets.js';import {logoSvg} from '${base}shared/logo-asset.js';import {embedVectorLogo} from '${base}cv-pdf-vector.js';import {cvPdf} from '${base}cv-pdf.js';import {bindCvLibrary} from '${base}cv-library.js';import {bindCvBranding} from '${base}cv-branding.js';import editorMarkup from '${base}shared/profile-media-editor.html.js';window.assetEditorMarkup=editorMarkup;import {createCvAssetFixture} from './scripts/cv-asset-fixture.mjs';window.createCvAssetFixture=createCvAssetFixture;import {PDFDocument} from 'pdf-lib';import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/legacy/build/pdf.mjs';import worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';window.inspectAssetPdf=async bytes=>{const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));GlobalWorkerOptions.workerSrc=url;const task=getDocument({data:new Uint8Array(bytes),isEvalSupported:false});try{const pdf=await task.promise,pages=[];for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);pages.push((await page.getTextContent()).items.map(item=>({text:item.str,x:item.transform[4],y:item.transform[5]})));}return pages;}finally{await task.destroy();URL.revokeObjectURL(url);}};window.assets={...codec,...library,...logos,...brands,logoSvg,embedVectorLogo,cvPdf,PDFDocument,bindCvLibrary,bindCvBranding};`,resolveDir:root},bundle:true,format:'iife',platform:'browser',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'worker-text',setup(b){b.onLoad({filter:/pdf\.worker\.mjs$/},async a=>({contents:await readFile(a.path,'utf8'),loader:'text'}));}}],write:false});
 server=createServer((req,res)=>{if(req.url==='/test.js'){res.setHeader('content-type','text/javascript');res.end(bundle.outputFiles[0].contents);}else res.end('<!doctype html><div class="control-center-cv"><div id="library"></div><div id="logo"></div></div><script src="/test.js"></script>');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));browser=await chromium.launch({headless:true});page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.assets);
});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));});

test('Default skill indicators retain release PDF drawing streams exactly',async()=>{
 const root=new URL('../',import.meta.url).pathname;
 const legacy=await build({stdin:{resolveDir:root,contents:`import {cvPdf} from './assets/js/layers/control-center/operations/cv-pdf.js';window.releaseCvPdf=cvPdf;`},bundle:true,format:'iife',platform:'browser',write:false,loader:{'.ttf':'binary'},plugins:[{name:'release-profile-owners',setup(b){b.onLoad({filter:/[/\\]cv-(?:pdf|model|presentation|presentation-layout)\.js$|[/\\]cv\.json$/},args=>({contents:execFileSync('git',['show','8975a08:'+relative(root,args.path)],{cwd:root,encoding:'utf8'}),loader:args.path.endsWith('.json')?'json':'js'}));}}]});
 await page.addScriptTag({content:legacy.outputFiles[0].text});
 const results=await page.evaluate(async()=>{
  const sections=[{id:'skills',label:'Skills'},{id:'languages',label:'Languages'}],result=[];
  for(const meterView of ['default','compact','custom'])for(const explicit of [false,true]){
   const cv={display_name:'Baseline fixture',presentation:{photo:false,meterView,meterGap:22,...(explicit?{skillsDisplay:'indicator',showSkillRatings:true}:{})},skills:[{title:'Research',organization:'73%'},{title:'Unrated'},{title:'Zero assessment',organization:'0%'}],languages:[{title:'English',organization:'Advanced'}]},options={ring:{width:1,opacity:.25}};
   result.push({current:Array.from(await window.assets.cvPdf(cv,sections,options)),release:Array.from(await window.releaseCvPdf(cv,sections,options))});
  }return result;
 });
 const streams=async bytes=>{const pdf=await PDFDocument.load(Uint8Array.from(bytes));return pdf.getPages().map(page=>page.node.Contents().asArray().map(ref=>Buffer.from(decodePDFRawStream(pdf.context.lookup(ref)).decode()).toString('base64')));};
 for(const result of results)assert.deepEqual(await streams(result.current),await streams(result.release));
});

test('SVG upload preserves shapes and gradients; PNG remains an unchanged raster',async()=>{
 const result=await page.evaluate(async svg=>{const a=window.assets,file=new File([svg],'name.svg',{type:'image/svg+xml'}),data=await a.encodeCvLogo(file);const canvas=document.createElement('canvas');canvas.width=canvas.height=2;canvas.getContext('2d').fillRect(0,0,1,1);const png=await (await fetch(canvas.toDataURL())).blob(),pngFile=new File([png],'name.png',{type:'image/png'});return {data,svg:a.svgText(data),png:await a.encodeCvLogo(pngFile),original:await a.blobData(pngFile)};},svg);
 assert.match(result.data,/^data:image\/svg\+xml;base64,/);assert.match(result.svg,/<linearGradient/);assert.match(result.svg,/<path/);assert.equal(result.png,result.original);
});
test('SVG rejects active content, external references, CSS escapes, raster images and empty slots',async()=>{
 const cases=['<script>alert(1)</script>','<image href="https://example.test/a.png"/>','<path onload="alert(1)" d="M0 0H10V10Z"/>','<path fill="url(https://example.test/x)" d="M0 0H10V10Z"/>','<foreignObject/>','<path style="fill:u\\72l(https://example.test/x)" d="M0 0H10V10Z"/>',''];
 for(const body of cases)assert.equal(await page.evaluate(body=>{try{window.assets.logoSvg('<svg xmlns="http://www.w3.org/2000/svg">'+body+'</svg>');return false;}catch{return true;}},body),true,body);
 assert.equal(await page.evaluate(()=>{try{window.assets.logoSvg('<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H1V1Z"/></svg>');return false;}catch{return true;}}),true);
});
test('sanitized style paint remains vector artwork',async()=>{
 const text=await page.evaluate(async()=>window.assets.logoSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path style="fill:#123456;stroke:none" d="M0 0H10V10Z"/></svg>').text());assert.match(text,/fill="(?:#123456|rgb\(18, 52, 86\))"/);assert.doesNotMatch(text,/style=/);
});
test('vector PDF embeds path and gradient operators without image XObjects',async()=>{
 const bytes=await page.evaluate(async svg=>{const a=window.assets,pdf=await a.PDFDocument.create(),data=await a.sourceLogoData(new File([svg],'logo.svg',{type:'image/svg+xml'})),vector=await a.embedVectorLogo(pdf,data);pdf.addPage([300,200]).drawPage(vector,{x:10,y:10,width:200,height:60});return Array.from(await pdf.save());},svg);
 const pdf=await PDFDocument.load(Uint8Array.from(bytes));let images=0,forms=0,streams='';
 for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){const subtype=object.dict.get(PDFName.of('Subtype'));if(subtype===PDFName.of('Image'))images++;if(subtype===PDFName.of('Form'))forms++;streams+=new TextDecoder().decode(decodePDFRawStream(object).decode());}
 assert.equal(images,0);assert.ok(forms>0);assert.match(streams,/\/Sh\d+ scn/);assert.match(streams,/\b(?:m|l|re)\b/);
});
test('physical SVG units do not enlarge or clip artwork inside the vector PDF form',async()=>{
 const bytes=await page.evaluate(async()=>{const a=window.assets,source='<svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="4mm" viewBox="0 0 20 4"><rect width="4" height="4" fill="#ff0000"/><rect x="16" width="4" height="4" fill="#0000ff"/></svg>',pdf=await a.PDFDocument.create(),data=await a.sourceLogoData(new File([source],'physical.svg',{type:'image/svg+xml'})),vector=await a.embedVectorLogo(pdf,data);pdf.addPage([200,40]).drawPage(vector,{width:200,height:40});return Array.from(await pdf.save());});
 const pdf=await PDFDocument.load(Uint8Array.from(bytes));let forms='';for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream&&object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms+=new TextDecoder().decode(decodePDFRawStream(object).decode());
 assert.doesNotMatch(forms,/2\.8346/);assert.match(forms,/16 0 (?:4 4 re|m)/);
});
test('full profile PDF renders SVG name and entry logos without rasterization',async()=>{
 const downloading=page.waitForEvent('download');
 await page.evaluate(async svg=>{const a=window.assets,data=await a.sourceLogoData(new File([svg],'logo.svg',{type:'image/svg+xml'}));const bytes=await a.cvPdf({display_name:'Asset test',first_name:'Asset',last_name:'Test',presentation:{useNameLogo:true,nameLogoRole:'wordmark',brandLogoRole:'wordmark',brandLogos:{wordmark:data},logoData:data},experience:[{title:'Designer',organization:'Company',logos:{icon:data}}]},[{id:'experience',label:'Experience'}]);const link=document.createElement('a');link.download='Vector-profile.pdf';link.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);},svg);
 const download=await downloading,chunks=[];for await(const chunk of await download.createReadStream())chunks.push(chunk);
 assert.equal(download.suggestedFilename(),'Vector-profile.pdf');
 const pdf=await PDFDocument.load(Buffer.concat(chunks));let forms=0,images=0;for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms++;}assert.ok(forms>0);assert.equal(images,0);
});
test('PDF company, role and left location share one text edge without reserving a missing logo column',async()=>{
 const results=await page.evaluate(async svg=>{
  const logo=await window.assets.sourceLogoData(new File([svg],'company.svg',{type:'image/svg+xml'})),results=[];
  for(const [hasLogo,metadataPosition,entry_display]of [[true,'left'],[false,'left'],[true,'right'],[true,'left','both']]){
   const bytes=await window.assets.cvPdf({display_name:'Entry alignment',presentation:{metadataPosition},experience:[{title:'Creative director',organization:'Example company',location:'Zagreb',entry_display,...(hasLogo?{logos:{icon:logo}}:{})}]},[{id:'experience',label:'Experience'}]);results.push({hasLogo,metadataPosition,items:(await window.inspectAssetPdf(bytes)).flat()});
  }return results;
 },svg);
 const geometry=result=>Object.fromEntries(['Creative director','Example company','Zagreb'].map(name=>[name,result.items.find(item=>item.text===name)]));
 for(const result of results){const rows=geometry(result);assert(rows['Creative director']&&rows['Example company']&&rows.Zagreb);assert.ok(Math.abs(rows['Creative director'].x-rows['Example company'].x)<.1);if(result.metadataPosition==='left')assert.ok(Math.abs(rows.Zagreb.x-rows['Creative director'].x)<.1);else assert.ok(rows.Zagreb.x>rows['Creative director'].x+100);assert.ok(rows.Zagreb.y<rows['Creative director'].y);}
 assert.ok(geometry(results[0])['Creative director'].x>geometry(results[1])['Creative director'].x);
});
test('PDF company spacing is independent of its text and logo alignment',async()=>{
 const positions=await page.evaluate(async()=>{const result=[];for(const entryOrganizationGap of [0,16]){const bytes=await window.assets.cvPdf({display_name:'Spacing',presentation:{photo:false,entryOrganizationGap},experience:[{title:'Role',organization:'Company',description:'Details'}]},[{id:'experience',label:'Experience'}]);result.push((await window.inspectAssetPdf(Array.from(bytes))).flat());}return result;});
 const distance=items=>items.find(row=>row.text==='Company').y-items.find(row=>row.text==='Role').y;assert.ok(Math.abs(distance(positions[1])-distance(positions[0])-16)<.1);for(const items of positions)assert.ok(Math.abs(items.find(row=>row.text==='Company').x-items.find(row=>row.text==='Role').x)<.1);
});
test('PDF entry roles embed independent fonts, sizes and opacity while retaining selectable text',async()=>{
 const bytes=await page.evaluate(async()=>Array.from(await window.assets.cvPdf({display_name:'Typography',presentation:{entryTitleFont:'liberation-bold',entryTitleScale:125,entryTitleOpacity:100,entryOrganizationFont:'noto-serif',entryOrganizationScale:110,entryOrganizationOpacity:37,entryMetadataFont:'noto-mono',entryMetadataScale:90,entryMetadataOpacity:45,entryDescriptionFont:'liberation-italic',entryDescriptionScale:115,entryDescriptionOpacity:80},experience:[{title:'Role title',organization:'Company name',location:'Location',start:'2025-01-01',description:'Selectable supporting details.'}]},[{id:'experience',label:'Experience'}])));
 const pdf=await PDFDocument.load(Uint8Array.from(bytes)),sizes=[],opacities=[];let fontCount=0;
 if(process.env.PROFILE_PDF_REVIEW)await writeFile(process.env.PROFILE_PDF_REVIEW,Uint8Array.from(bytes));
 for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){const operators=new TextDecoder().decode(decodePDFRawStream(object).decode());for(const match of operators.matchAll(/([0-9.]+)\s+Tf\b/g))sizes.push(Number(match[1]));}
 for(const sheet of pdf.getPages()){const fonts=sheet.node.Resources().lookup(PDFName.of('Font'));fontCount=Math.max(fontCount,fonts?.keys().length||0);const states=sheet.node.Resources().lookup(PDFName.of('ExtGState'));for(const key of states?.keys()||[]){const value=states.lookup(key).get(PDFName.of('ca'));if(value)opacities.push(value.asNumber());}}
 assert.ok(fontCount>=5);const base=config.presentation.scales.find(field=>field.id==='bodyScale').base;assert.ok(sizes.some(size=>Math.abs(size-base*1.25)<.001));assert.ok(opacities.includes(.37));assert.ok(opacities.includes(.45));assert.ok(opacities.includes(.8));const items=(await page.evaluate(bytes=>window.inspectAssetPdf(bytes),bytes)).flat();assert.ok(items.some(item=>item.text==='Selectable supporting details.'));
});
test('Profile PDF preserves the historical nationality flag as coloured vector artwork',async()=>{
 const path='core/identity/profile/iran-lion-sun.svg',source=await readFile(new URL('../registry/icons/source/'+path,import.meta.url),'utf8');
 const bytes=await page.evaluate(async({path,source})=>Array.from(await window.assets.cvPdf({display_name:'Nationality',pdf_personal_details:{nationality:'IR'}},[],{iconImages:{[path]:'data:image/svg+xml;base64,'+btoa(source)}})),{path,source});
 const pdf=await PDFDocument.load(Uint8Array.from(bytes));let images=0,forms=0,streams='';
 for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms++;streams+=new TextDecoder().decode(decodePDFRawStream(object).decode());}
 assert.equal(images,0);assert.ok(forms>0);assert.match(streams,/0\.192156\d* 0\.607843\d* 0\.258823\d* (?:scn|rg)/);
 const pages=await page.evaluate(bytes=>window.inspectAssetPdf(bytes),bytes);assert.ok(pages.flat().some(item=>item.text==='Iranian'));
});
test('assigned branding colour preserves vector paths and leaves reused entry artwork unchanged',async()=>{
 const bytes=await page.evaluate(async svg=>{const a=window.assets,data=await a.sourceLogoData(new File([svg],'logo.svg',{type:'image/svg+xml'}));return Array.from(await a.cvPdf({display_name:'Tint test',presentation:{logoData:data,brandLogos:{wordmark:data},useNameLogo:true,nameLogoRole:'wordmark',logoColor:'#123456'},experience:[{title:'Designer',organization:'Company',logos:{icon:data}}]},[{id:'experience',label:'Experience'}]));},svg);
 const pdf=await PDFDocument.load(Uint8Array.from(bytes));let images=0,streams='';for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;streams+=new TextDecoder().decode(decodePDFRawStream(object).decode());}
 assert.equal(images,0);assert.match(streams,/0\.070588\d* 0\.203921\d* 0\.337254\d* (?:scn|rg)/);assert.match(streams,/\/Sh\d+ scn/);
});
test('vector branding tint retains explicit no-fill artwork',async()=>{
 const bytes=await page.evaluate(async()=>{const a=window.assets,source='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ff0000"><path d="M2 2L22 2L22 22Z"/></svg>',pdf=await a.PDFDocument.create(),data=await a.sourceLogoData(new File([source],'outline.svg',{type:'image/svg+xml'})),vector=await a.embedVectorLogo(pdf,data,'#123456');pdf.addPage([24,24]).drawPage(vector);return Array.from(await pdf.save());});
 const pdf=await PDFDocument.load(Uint8Array.from(bytes));let forms='';for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream&&object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms+=new TextDecoder().decode(decodePDFRawStream(object).decode());
 assert.match(forms,/\bS\b/);assert.doesNotMatch(forms,/\bf\*?\b/);
});
test('PNG tint keeps original dimensions and transparency without modifying its source',async()=>{
 const result=await page.evaluate(async()=>{const canvas=document.createElement('canvas');canvas.width=48;canvas.height=16;canvas.getContext('2d').fillRect(4,4,8,8);const source=canvas.toDataURL(),tinted=await window.assets.tintPngLogo(source,'#123456'),image=new Image();image.src=tinted;await image.decode();canvas.getContext('2d').clearRect(0,0,48,16);canvas.getContext('2d').drawImage(image,0,0);return {width:image.naturalWidth,height:image.naturalHeight,paint:Array.from(canvas.getContext('2d').getImageData(5,5,1,1).data),transparent:canvas.getContext('2d').getImageData(0,0,1,1).data[3],sourceUnchanged:source!==tinted};});
 assert.deepEqual(result,{width:48,height:16,paint:[18,52,86,255],transparent:0,sourceUnchanged:true});
});
test('private originals are retained once and reused without a second insert; foreign assets fail',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),{rows,user,context}=fixture;
  const file=new File([svg],'My logo.svg',{type:'image/svg+xml'});await a.retainLogoAsset(context,file);const available=await a.listLogoAssets(context),reused=await a.downloadLogoAsset(context,available[0]);let foreign=false;try{a.assetPath(user,{id:'96000000-0000-0000-0000-000000000093',account_id:'other'});}catch{foreign=true;}fixture.session.user={id:'changed'};let changed=false;try{await a.verifyAssetOwner({...context,user:{id:'96000000-0000-0000-0000-000000000091'}});}catch{changed=true;}
  return {count:rows.length,text:await reused.text(),foreign,changed,kind:rows[0].asset_kind};
 },svg);assert.equal(result.count,1);assert.equal(result.text,svg);assert.equal(result.kind,'logos');assert.equal(result.foreign,true);assert.equal(result.changed,true);
});
test('registered availability excludes empty vectors and all supplied artwork has shapes',async()=>{
 const config=JSON.parse(await readFile(new URL('../assets/data/control-center/cv.json',import.meta.url)));
 for(const asset of config.library.brandAssets){const text=await readFile(new URL('../registry/icons/source/'+asset.path,import.meta.url),'utf8');if(asset.available){assert.match(text,/<(?:path|polygon|rect|circle)\b/);assert.doesNotMatch(text,/data-artwork-status=["']pending/);await page.evaluate(async text=>window.assets.logoSvg(text).text(),text);}else assert.doesNotMatch(text,/<(?:path|polygon|rect|circle)\b/);}
 assert.equal((await page.evaluate(()=>window.assets.registeredBrandAssets())).length,4);
});
test('Private library thumbnails verify ownership and release their preview URLs',async()=>{
 await page.evaluate(async svg=>{
  const a=window.assets,host=document.createElement('div');host.id='thumbnail-fixture';document.body.append(host);const fixture=window.createCvAssetFixture(host),row=await a.retainLogoAsset(fixture.context,new File([svg],'Preview.svg',{type:'image/svg+xml'}));window.thumbnailFixture=fixture;const target=document.createElement('span');target.id='private-thumbnail';target.style.cssText='display:block;position:fixed;top:0;left:0;width:48px;height:48px';host.append(target);window.thumbnailRevoked=[];const revoke=URL.revokeObjectURL.bind(URL);window.restoreThumbnailRevoke=()=>{URL.revokeObjectURL=revoke;};URL.revokeObjectURL=url=>{window.thumbnailRevoked.push(url);revoke(url);};a.mountPrivateAssetThumbnail(target,{...row,asset_kind:'logos',mime_type:'image/svg+xml',filename:'Preview.svg'},fixture.context);
 },svg);
 await page.waitForFunction(()=>document.querySelector('#private-thumbnail')?.dataset.thumbnailState==='ready');const url=await page.locator('#private-thumbnail img').getAttribute('src');assert.match(url,/^blob:/);assert((await page.locator('#private-thumbnail img').evaluate(image=>image.naturalWidth))>0);await page.locator('#private-thumbnail').evaluate(node=>node.remove());await page.waitForFunction(url=>window.thumbnailRevoked.includes(url),url);
 await page.evaluate(()=>{const target=document.createElement('span');target.id='private-thumbnail';target.style.cssText='display:block;position:fixed;top:0;left:0;width:48px;height:48px';document.querySelector('#thumbnail-fixture').append(target);window.thumbnailFixture.session.user={id:'foreign-account'};window.assets.mountPrivateAssetThumbnail(target,{id:'96000000-0000-0000-0000-000000000093',asset_kind:'logos'},window.thumbnailFixture.context);});await page.waitForFunction(()=>document.querySelector('#private-thumbnail')?.dataset.thumbnailState==='error');assert.equal(await page.locator('#private-thumbnail img').count(),0);await page.evaluate(()=>{document.querySelector('#thumbnail-fixture').remove();window.restoreThumbnailRevoke();});
});
test('new opaque or invisible artwork is rejected, without converting PNG to vectors',async()=>{
 const results=await page.evaluate(async()=>{
  const a=window.assets,canvas=document.createElement('canvas');canvas.width=canvas.height=2;const context=canvas.getContext('2d');context.fillRect(0,0,2,2);const png=await (await fetch(canvas.toDataURL())).blob();let opaque=false,invisible=false;
  try{await a.safeLogoFile(new File([png],'opaque.png',{type:'image/png'}));}catch{opaque=true;}
  try{await a.safeLogoFile(new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="none" d="M0 0H10V10Z"/></svg>'],'empty.svg',{type:'image/svg+xml'}));}catch{invisible=true;}
  return {opaque,invisible};
 });assert.deepEqual(results,{opaque:true,invisible:true});
});
test('library tabs merge icons and logos, retain originals and reuse them through the focused logo chooser',async()=>{
 await page.evaluate(()=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),{rows,user,client}=fixture;window.assetTestFixture=fixture;
  window.assetTestRows=rows;window.openAssetLibrary=a.bindCvLibrary({host:document.querySelector('#library'),client,user,isCurrent:()=>true,e:value=>String(value).replace(/[&<>"']/g,''),icon:()=>''});window.openAssetLibrary();
  a.bindCvLogo({entry:document.querySelector('#logo'),icon:()=>'',changed:()=>{},status:document.createElement('p')});
 });
 await page.getByRole('tab',{name:'Icons',exact:true}).click();
 await page.locator('[data-library-file]').setInputFiles({name:'Reusable.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 await page.waitForFunction(()=>window.assetTestRows.length===1&&document.querySelector('[data-library-list]').textContent.includes('Reusable.svg'));
 await page.getByRole('button',{name:'Logo',exact:true}).click();await page.getByRole('button',{name:'Add from library',exact:true}).click();await page.getByRole('radio',{name:'Reusable.svg · Vector SVG',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#logo').dataset.cvLogo?.startsWith('data:image/svg+xml;'));
 assert.equal(await page.evaluate(()=>window.assetTestRows.length),1);
 assert.deepEqual(await page.getByRole('tab').allTextContents(),config.library.assetSections.map(section=>section.label));assert.equal(await page.locator('[data-library-category]').count(),0);assert.equal(config.library.defaultCategory,'document');assert.equal(await page.getByRole('radio',{name:'Reusable.svg · Vector SVG',exact:true}).getAttribute('aria-checked'),'true');
 await page.getByRole('button',{name:'Close logo chooser'}).click();
});
test('chooser uploads retain their original even when the selected profile codec is too large',async()=>{
 const large=svg.replace('M0 0H200V60H0Z','M0 0H200V60H0Z'+' '.repeat(110000));
 await page.getByRole('button',{name:'Logo',exact:true}).click();
 await page.locator('.control-center-cv-logo-dialog input[type=file]').setInputFiles({name:'Large-original.svg',mimeType:'image/svg+xml',buffer:Buffer.from(large)});
 await page.waitForFunction(()=>document.querySelector('.control-center-cv-logo-dialog [role=status]').textContent.includes('original remains in your library'));
 assert.equal(await page.evaluate(()=>window.assetTestRows.length),2);
 await page.getByRole('button',{name:'Close logo chooser'}).click();
});
test('PDF uses its independent birth DTO and entry date precision',async()=>{
 const pages=await page.evaluate(async()=>{
  const bytes=await window.assets.cvPdf({display_name:'Date profile',personal_details:{date_of_birth:'1980-02-04'},pdf_personal_details:{birth_year:'2000'},presentation:{dobDisplay:'full-date'},experience:[{title:'Designer',start:'2019-05-17',end:'2020-06-18',date_precision:'month-year'}]},[{id:'experience',label:'Experience'}]);return window.inspectAssetPdf(bytes);
 });const text=pages.flat().map(item=>item.text).join(' ');assert.match(text,/2000/);assert.doesNotMatch(text,/1980/);assert.match(text,/May 2019/);assert.match(text,/Jun 2020/);assert.doesNotMatch(text,/17 May|18 Jun/);
});
test('PDF contact details and age share one row when their combined width fits',async()=>{
 const pages=await page.evaluate(async()=>window.inspectAssetPdf(await window.assets.cvPdf({display_name:'Contact profile',location:'Zagreb',email:'profile@example.test',phone:'+4917631123428',pdf_personal_details:{birth_age:34},presentation:{dobDisplay:'age'}},[])));
 const items=pages.flat(),contacts=['Zagreb','profile@example.test','+4917631123428','34'].map(text=>items.find(item=>item.text===text));assert.ok(contacts.every(Boolean));assert.equal(new Set(contacts.map(item=>Math.round(item.y))).size,1);
});
test('PDF section markers stay vector and guides continue across page breaks',async()=>{
 const documents=await page.evaluate(async()=>{
  const result={};for(const sectionMarker of ['plain','dot','guide'])result[sectionMarker]=Array.from(await window.assets.cvPdf({display_name:'Section styling',presentation:{sectionMarker,separator:false,entrySeparators:false,photo:false},experience:[{title:'Position',organization:'Company',description:'Complete readable experience details. '.repeat(400)}]},[{id:'experience',label:'Experience'}]));return result;
 });
 for(const [mode,bytes]of Object.entries(documents)){
  const pdf=await PDFDocument.load(Uint8Array.from(bytes));assert(pdf.getPageCount()>1);let curves=0,lines=0;
  for(const page of pdf.getPages()){const contents=page.node.Contents();let text='';for(let i=0;i<contents.size();i++)text+=new TextDecoder().decode(decodePDFRawStream(pdf.context.lookup(contents.get(i))).decode());curves+=(text.match(/\bc\n/g)||[]).length;const strokes=(text.match(/\bl\n/g)||[]).length;lines+=strokes;if(mode==='guide')assert(strokes>0,'Every page continues its section guide');}
  assert.equal(curves>0,mode!=='plain');assert.equal(lines>0,mode==='guide');
 }
});
test('PDF heading gap is independent of entry detail spacing and hidden sections retain no output',async()=>{
 const read=async gap=>page.evaluate(async gap=>window.inspectAssetPdf(await window.assets.cvPdf({display_name:'Spacing',presentation:{sectionHeadingGap:gap,hiddenSections:['education'],separator:false},experience:[{title:'First position'}],education:[{title:'Hidden education'}]},[{id:'experience',label:'Experience'},{id:'education',label:'Education'}])),gap);
 const a=(await read(6)).flat(),b=(await read(18)).flat();assert.equal(a.find(item=>item.text==='First position').y-b.find(item=>item.text==='First position').y,12);assert.equal(a.find(item=>item.text==='Experience').y,b.find(item=>item.text==='Experience').y);assert(!b.some(item=>item.text==='Hidden education'||item.text==='Education'));
});
test('PDF inline identities retain vector icons and align title issuer and supporting detail',async()=>{
 const bytes=await page.evaluate(async svg=>{const a=window.assets,logo=await a.sourceLogoData(new File([svg],'Icon.svg',{type:'image/svg+xml'}));return Array.from(await a.cvPdf({display_name:'Inline profile',presentation:{photo:false,separator:false},certifications:[{title:'Qualification',organization:'Institute',description:'Supporting detail.',entry_display:'inline',logos:{icon:logo}}]},[{id:'certifications',label:'Certifications'}]));},svg);
 const items=(await page.evaluate(bytes=>window.inspectAssetPdf(bytes),bytes)).flat(),title=items.find(item=>item.text==='Qualification'),issuer=items.find(item=>item.text==='Institute'),detail=items.find(item=>item.text==='Supporting detail.');assert(title&&issuer&&detail);assert(title.x<issuer.x);assert(Math.abs(title.y-issuer.y)<2);assert(detail.y<Math.min(title.y,issuer.y));const pdf=await PDFDocument.load(Uint8Array.from(bytes));assert(![...pdf.context.enumerateIndirectObjects()].some(([,object])=>object instanceof PDFRawStream&&object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image')));
});
test('PDF actual logo fallback role controls dimensions, while company gap controls text placement',async()=>{
 const generate=async options=>page.evaluate(async({svg,options})=>{
  const a=window.assets,data=await a.sourceLogoData(new File([svg],'logo.svg',{type:'image/svg+xml'}));return Array.from(await a.cvPdf({display_name:'Scaling',presentation:options,experience:[{title:'Designer',organization:'Company',logos:{wordmark:data}}]},[{id:'experience',label:'Experience'}]));
 },{svg,options});
 const small=await generate({wordmarkLogoScale:50,iconLogoScale:200,logoCompanyGap:0}),large=await generate({wordmarkLogoScale:150,iconLogoScale:50,logoCompanyGap:32});
 const company=async bytes=>(await page.evaluate(bytes=>window.inspectAssetPdf(bytes),bytes)).flat().find(item=>item.text==='Company');
 const first=await company(small),second=await company(large);assert.ok(second.x>first.x+32);
 const draws=async bytes=>{const pdf=await PDFDocument.load(Uint8Array.from(bytes)),content=pdf.getPages()[0].node.Contents(),streams=[];for(let i=0;i<content.size();i++){const object=pdf.context.lookup(content.get(i));streams.push(new TextDecoder().decode(decodePDFRawStream(object).decode()));}return streams.join('\n');};
 assert.notEqual(await draws(small),await draws(large));
});
test('PDF footer honors bottom spacing without expanding minimized birth data',async()=>{
 const read=async bottomSpacing=>page.evaluate(async bottomSpacing=>{
  const bytes=await window.assets.cvPdf({display_name:'Footer',pdf_personal_details:{birth_age:30},presentation:{dobDisplay:'age',linksPlacement:'footer',linksStyle:'label',bottomSpacing,footerGap:12},links:[{platform:'website',label:'Portfolio',url:'https://example.test/'}]},[]);return window.inspectAssetPdf(bytes);
 },bottomSpacing);
 const base=(await read(0)).flat(),offset=(await read(40)).flat();assert.equal(offset.find(item=>item.text==='Portfolio').y-base.find(item=>item.text==='Portfolio').y,40);assert.ok(offset.some(item=>item.text==='30'));
});
test('PDF icon role follows its configured base and bounds independently of other logo roles',async()=>{
 const config=JSON.parse(await readFile(new URL('../assets/data/control-center/cv.json',import.meta.url))),field=config.presentation.scales.find(field=>field.id==='iconLogoScale'),base=config.pdfLayout.iconLogoSize;
 const position=async iconLogoScale=>page.evaluate(async({svg,iconLogoScale})=>{
  const a=window.assets,data=await a.sourceLogoData(new File([svg],'icon.svg',{type:'image/svg+xml'}));const bytes=await a.cvPdf({display_name:'Icon sizing',presentation:{iconLogoScale,symbolLogoScale:200,wordmarkLogoScale:200,logoCompanyGap:0},experience:[{title:'Designer',organization:'Company',logos:{icon:data}}]},[{id:'experience',label:'Experience'}]);return (await window.inspectAssetPdf(bytes)).flat().find(item=>item.text==='Company').x;
 },{svg,iconLogoScale});
 assert.equal(await position(field.default),config.pdfLayout.margin+base*field.default/100);assert.equal(await position(field.min),config.pdfLayout.margin+base*field.min/100);assert.equal(await position(field.max),config.pdfLayout.margin+base*field.max/100);assert.equal(await position(field.min-50),config.pdfLayout.margin+base*field.min/100);assert.equal(await position(field.max+200),config.pdfLayout.margin+base*field.max/100);
});
test('PDF compact and custom meters center label/ring groups and apply the custom 22 point gap',async()=>{
 const config=JSON.parse(await readFile(new URL('../assets/data/control-center/cv.json',import.meta.url))),positions={};
 for(const meterView of ['default','compact','custom']){
  const {bytes,items}=await page.evaluate(async({meterView,languageLevel})=>{const p={photo:false,separator:false,entrySeparators:false,languageIcons:false,meterView,meterGap:22},bytes=await window.assets.cvPdf({display_name:'Meter geometry',presentation:p,publicPresentation:p,skills:[{title:'Analysis',organization:'75%'}],languages:[{title:'English',organization:languageLevel}]},[{id:'skills',label:'Skills'},{id:'languages',label:'Languages'}],{ring:{width:1,opacity:.25}});return {bytes:Array.from(bytes),items:(await window.inspectAssetPdf(bytes)).flat()};},{meterView,languageLevel:config.languageScale.find(level=>level.value===75).label});
  const pdf=await PDFDocument.load(Uint8Array.from(bytes)),streams=pdf.getPages()[0].node.Contents();let content='';for(let i=0;i<streams.size();i++)content+=new TextDecoder().decode(decodePDFRawStream(pdf.context.lookup(streams.get(i))).decode());
  const translations=[...content.matchAll(/1 0 0 1 ([\d.+-]+) ([\d.+-]+) cm/g)].map(match=>({x:Number(match[1]),y:Number(match[2])})).filter(point=>point.x>0&&point.y>0),rings=[...new Map(translations.map(point=>[point.y,point])).values()];assert.equal(rings.length,2);
  positions[meterView]=['Analysis','English'].map((name,index)=>{
   const label=items.find(item=>item.text===name),right=rings[index].x+24;assert(label,JSON.stringify({meterView,name,items}));assert(label.x>=config.pdfLayout.margin);assert(right<=config.pdfLayout.width-config.pdfLayout.margin+.01);
   if(meterView==='default')assert.equal(label.x,config.pdfLayout.margin);else{assert(Math.abs((label.x+right)/2-config.pdfLayout.width/2)<.01);assert(right-label.x<config.pdfLayout.width-2*config.pdfLayout.margin);}
   return {left:label.x,right};
  });
 }
 positions.custom.forEach((custom,index)=>{const compact=positions.compact[index],difference=22-config.pdfLayout.gap;assert(Math.abs((custom.right-custom.left)-(compact.right-compact.left)-difference)<.01);assert(Math.abs(custom.left-compact.left+difference/2)<.01);});
});
test('PDF compact skill and language lists share consistent name and indicator edges',async()=>{
 for(const meterView of ['compact','custom']){
  const {bytes,items}=await page.evaluate(async meterView=>{const p={photo:false,separator:false,languageIcons:false,meterView,meterGap:22},bytes=await window.assets.cvPdf({display_name:'Aligned meters',presentation:p,publicPresentation:p,skills:[{title:'Design',organization:'75%'},{title:'Product strategy',organization:'60%'}],languages:[{title:'English',organization:'Fluent'},{title:'French',organization:'Basic'}]},[{id:'skills',label:'Skills'},{id:'languages',label:'Languages'}],{ring:{width:1,opacity:.25}});return {bytes:Array.from(bytes),items:(await window.inspectAssetPdf(bytes)).flat()};},meterView);
  const pdf=await PDFDocument.load(Uint8Array.from(bytes)),streams=pdf.getPages()[0].node.Contents();let content='';for(let i=0;i<streams.size();i++)content+=new TextDecoder().decode(decodePDFRawStream(pdf.context.lookup(streams.get(i))).decode());
  const translations=[...content.matchAll(/1 0 0 1 ([\d.+-]+) ([\d.+-]+) cm/g)].map(match=>({x:Number(match[1]),y:Number(match[2])})).filter(point=>point.x>0&&point.y>0),rings=[...new Map(translations.map(point=>[point.y,point])).values()];assert.equal(rings.length,4);
  for(const [names,index]of [[['Design','Product strategy'],0],[['English','French'],2]]){const labels=names.map(name=>items.find(item=>item.text===name));assert(labels.every(Boolean));assert(Math.abs(labels[0].x-labels[1].x)<.01);assert(Math.abs(rings[index].x-rings[index+1].x)<.01);}
 }
});
test('existing photos, header and PNG/SVG roles reconcile once across repeated library sessions',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(0,0,32,32);const png=canvas.toDataURL(),photo=canvas.toDataURL('image/jpeg');canvas.getContext('2d').fillStyle='red';canvas.getContext('2d').fillRect(0,0,32,32);const header=canvas.toDataURL('image/jpeg'),vector=await a.sourceLogoData(new File([svg],'Original.svg',{type:'image/svg+xml'}));
  const profile={presentation:{photoData:photo,headerData:header,brandLogos:{wordmark:png}},publicPresentation:{photoData:photo,headerData:header,brandLogos:{wordmark:png}},experience:[{title:'Designer',logos:{icon:png,symbol:vector}}],links:[{label:'Portfolio',logos:{favicon:vector}}]};
  await a.synchronizeProfileAssets(fixture.context,profile);const initial=fixture.rows.length;await a.synchronizeProfileAssets({...fixture.context},profile);await a.synchronizeProfileAssets({...fixture.context},profile);
  return {initial,count:fixture.rows.length,uploads:fixture.counts.uploads,kinds:fixture.rows.reduce((map,row)=>({...map,[row.asset_kind]:(map[row.asset_kind]||0)+1}),{}),pngs:fixture.rows.filter(row=>row.mime_type==='image/png').length,svgs:fixture.rows.filter(row=>row.mime_type==='image/svg+xml').length};
 },svg);assert.equal(result.initial,4);assert.equal(result.count,4);assert.equal(result.uploads,4);assert.deepEqual(result.kinds,{photos:2,logos:2});assert.equal(result.pngs,1);assert.equal(result.svgs,1);
});
test('legacy icon use preserves its original classification without moving documents',async()=>{
 const result=await page.evaluate(async()=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),canvas=document.createElement('canvas');canvas.width=canvas.height=16;canvas.getContext('2d').fillRect(0,0,16,16);const data=canvas.toDataURL(),blob=await(await fetch(data)).blob(),id=crypto.randomUUID();
  fixture.rows.push({id,account_id:fixture.user.id,filename:'Legacy.png',asset_kind:'logos',mime_type:'image/png',byte_size:blob.size,revision:1,content_sha256:null},{id:crypto.randomUUID(),account_id:fixture.user.id,filename:'Document.png',asset_kind:'documents',mime_type:'image/png',byte_size:blob.size,revision:1,content_sha256:null});fixture.objects.set('control-center-cv-files/'+fixture.user.id+'/'+id,blob);
  await a.synchronizeProfileAssets(fixture.context,{skills:[{title:'Design',logo:data}]});await a.synchronizeProfileAssets(fixture.context,{skills:[{title:'Design',logo:data}]});
  const original=fixture.rows.find(row=>row.id===id);return {count:fixture.rows.length,kind:original.asset_kind,hash:original.content_sha256,uploads:fixture.counts.uploads,reclassified:fixture.counts.reclassified,document:fixture.rows.find(row=>row.asset_kind==='documents').filename};
 });assert.equal(result.count,2);assert.equal(result.kind,'logos');assert.match(result.hash,/^[a-f0-9]{64}$/);assert.equal(result.uploads,0);assert.equal(result.reclassified,1);assert.equal(result.document,'Document.png');
});
test('parallel retention coalesces identical originals and preserves original SVG bytes',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),file=new File([svg],'Source.svg',{type:'image/svg+xml'});
  const rows=await Promise.all([a.retainLogoAsset(fixture.context,file),a.retainLogoAsset({...fixture.context},file)]);await a.retainLogoAsset({...fixture.context},file);
  const object=fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+rows[0].id);return {count:fixture.rows.length,uploads:fixture.counts.uploads,same:rows[0].id===rows[1].id,text:await object.text()};
 },svg);assert.equal(result.count,1);assert.equal(result.uploads,1);assert.equal(result.same,true);assert.equal(result.text,svg);
});
test('header source selection and current-image crop do not save until confirmed',async()=>{
 await page.evaluate(async()=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),canvas=document.createElement('canvas');canvas.width=120;canvas.height=30;canvas.getContext('2d').fillRect(0,0,120,30);const blob=await(await fetch(canvas.toDataURL('image/jpeg',0.8))).blob(),file=new File([blob],'Reusable header.jpeg',{type:'image/jpeg'});await a.retainPhotoAsset(fixture.context,file);window.headerAssetFixture=fixture;window.expectedHeaderData=await a.blobData(file);
  a.registerAssetLibrary(document.querySelector('.control-center-cv'),fixture.context);const host=document.createElement('div');host.id='header-branding-fixture';document.querySelector('.control-center-cv').append(host);if(!document.querySelector('[data-profile-media-editor]')){const editor=document.createElement('div');editor.innerHTML=window.assetEditorMarkup;document.body.append(editor.firstElementChild);}let value={headerData:window.expectedHeaderData};a.bindCvBranding(host,{read:()=>value,update:next=>{value=next;window.selectedHeader=next.headerData;},icon:()=>'',channel:()=> 'public',e:String});
 });
 const header=page.locator('#header-branding-fixture [data-branding=headerData]');await header.getByRole('button',{name:'Edit header image',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-profile-media-editor-image]').src.startsWith('blob:'));assert.equal(await page.getByRole('dialog',{name:'Choose library photo'}).count(),0);await page.locator('[data-profile-media-editor-library]').click();const picker=page.getByRole('dialog',{name:'Choose library photo'});assert.equal(await picker.locator(':scope > .control-center-document-menu').count(),1);await picker.getByRole('button',{name:'Reusable header.jpeg',exact:true}).click();await page.locator('[data-profile-media-editor-close]').click();assert.equal(await page.evaluate(()=>window.selectedHeader),undefined);
 await header.getByRole('button',{name:'Edit current header image',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-profile-media-editor-image]').src.startsWith('blob:'));await page.locator('[data-profile-media-editor-close]').click();assert.equal(await page.evaluate(()=>window.selectedHeader),undefined);
 assert.deepEqual(await page.evaluate(()=>({records:window.headerAssetFixture.rows.length,uploads:window.headerAssetFixture.counts.uploads,accountWrites:[...window.headerAssetFixture.objects.keys()].some(key=>key.startsWith('control-center-photos/'))})),{records:1,uploads:1,accountWrites:false});
 await header.getByRole('button',{name:'Edit header image',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-profile-media-editor-image]').src.startsWith('blob:'));await page.locator('[data-profile-media-editor-remove]').click();await page.waitForFunction(()=>document.querySelector('[data-profile-media-editor]').hidden);assert.equal(await page.evaluate(()=>window.selectedHeader),undefined);assert.equal(await page.evaluate(()=>window.headerAssetFixture.rows.length),1);
});
test('known Inkscape and Sodipodi metadata is stripped only from the derived SVG',async()=>{
 const source='<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" inkscape:version="1.4" sodipodi:docname="synthetic.svg" viewBox="0 0 120 40"><sodipodi:namedview inkscape:zoom="3"/><g inkscape:label="Layer" transform="translate(4 4)"><path style="fill:#917c6f;stroke:none" d="M0 0H100V24H0Z"/></g></svg>';
 const result=await page.evaluate(async source=>{const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),file=new File([source],'Synthetic.svg',{type:'image/svg+xml'});const retained=await a.retainLogoAsset(fixture.context,file),original=await fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+retained.id).text();return {original,clean:a.svgText(await a.sourceLogoData(file))};},source);
 assert.equal(result.original,source);assert.doesNotMatch(result.clean,/inkscape|sodipodi|namedview/);assert.match(result.clean,/transform="translate\(4 4\)"/);assert.match(result.clean,/d="M0 0H100V24H0Z"/);assert.match(result.clean,/fill="(?:#917c6f|rgb\(145, 124, 111\))"/);
});
test('adding a raw original after an embedded derivative preserves its exact bytes and filename',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),prefix='<?xml version="1.0"?>\n<!--',suffix='-->\n',raw=prefix+'x'.repeat(4606-prefix.length-suffix.length-svg.length)+suffix+svg,original=new File([raw],'Provided.svg',{type:'image/svg+xml'}),data=await a.sourceLogoData(original),derived=await(await fetch(data)).blob();
  await a.retainPrivateAsset(fixture.context,new File([derived],'Profile wordmark.svg',{type:'image/svg+xml'}),'logos',{existing:true});
  const uploaded=await a.retainLogoAsset(fixture.context,original);await a.synchronizeProfileAssets(fixture.context,{presentation:{brandLogos:{wordmark:data}}});await a.retainLogoAsset({...fixture.context},original);
  const row=fixture.rows.find(row=>row.id===uploaded.id),file=fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+uploaded.id);
  return {count:fixture.rows.length,uploads:fixture.counts.uploads,name:row.filename,size:file.size,exact:await file.text()===raw,hash:row.content_sha256,rawHash:await a.assetContentHash(original),different:fixture.rows[0].id!==uploaded.id};
 },svg);assert.equal(result.count,2);assert.equal(result.uploads,2);assert.equal(result.name,'Provided.svg');assert.equal(result.size,4606);assert.equal(result.exact,true);assert.equal(result.hash,result.rawHash);assert.equal(result.different,true);
});
test('backfill adopts a legacy raw original without adding a derived duplicate',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),raw='<?xml version="1.0"?>\n<!-- retained original -->\n'+svg,file=new File([raw],'Original.svg',{type:'image/svg+xml'}),id=crypto.randomUUID();fixture.rows.push({id,account_id:fixture.user.id,filename:file.name,asset_kind:'logos',mime_type:file.type,byte_size:file.size,revision:1,content_sha256:null});fixture.objects.set('control-center-cv-files/'+fixture.user.id+'/'+id,file);
  const profile={presentation:{brandLogos:{wordmark:await a.sourceLogoData(file)}}};await a.synchronizeProfileAssets(fixture.context,profile);await a.synchronizeProfileAssets({...fixture.context},profile);return {count:fixture.rows.length,uploads:fixture.counts.uploads,id:fixture.rows[0].id===id,name:fixture.rows[0].filename,hash:fixture.rows[0].content_sha256,rawHash:await a.assetContentHash(file),text:await fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+id).text()===raw};
 },svg);assert.equal(result.count,1);assert.equal(result.uploads,0);assert.equal(result.id,true);assert.equal(result.name,'Original.svg');assert.equal(result.hash,result.rawHash);assert.equal(result.text,true);
});
test('two certificates reuse the exact vector source through raw and legacy derivative hash aliases',async()=>{
 const results=await page.evaluate(async svg=>{
  const a=window.assets,results=[];
  for(const identity of ['raw','derivative','older-codec']){
   const fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),raw='<?xml version="1.0"?>\n<!-- original editor export -->\n'+svg,file=new File([raw],'GoogleCoursera.svg',{type:'image/svg+xml'}),data=await a.sourceLogoData(file),derived=await(await fetch(data)).blob(),rawHash=await a.assetContentHash(file),derivedHash=await a.assetContentHash(derived),id=crypto.randomUUID();
   fixture.rows.push({id,account_id:fixture.user.id,filename:file.name,asset_kind:'logos',mime_type:file.type,byte_size:file.size,revision:1,content_sha256:identity==='raw'?rawHash:identity==='derivative'?derivedHash:'0'.repeat(64)});fixture.objects.set('control-center-cv-files/'+fixture.user.id+'/'+id,file);
   const profile={certifications:[{title:'First certificate',logos:{icon:data}},{title:'Second certificate',logos:{icon:data},logo:data}]};
   await a.synchronizeProfileAssets(fixture.context,profile);await a.synchronizeProfileAssets({...fixture.context},profile);
   const opened=await a.downloadLogoAsset(fixture.context,fixture.rows[0]),encoded=await a.encodeCvLogo(opened,{existing:true});
   fixture.context.readProfiles=()=>[{},profile];const inUse=await a.profileAssetInUse(fixture.context,fixture.rows[0]);
   const pdf=await a.PDFDocument.create(),vector=await a.embedVectorLogo(pdf,encoded);pdf.addPage([240,80]).drawPage(vector);
   results.push({identity,rows:fixture.rows.length,uploads:fixture.counts.uploads,id:fixture.rows[0].id===id,kind:fixture.rows[0].asset_kind,hash:fixture.rows[0].content_sha256,rawHash,distinctHash:rawHash!==derivedHash,original:await fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+id).text()===raw,vector:encoded.startsWith('data:image/svg+xml;base64,'),sameProfileSource:encoded===data,inUse,pdf:[...await pdf.save()]});
  }
  return results;
 },svg);
 for(const result of results){assert.equal(result.rows,1,result.identity);assert.equal(result.uploads,0);assert.equal(result.id,true);assert.equal(result.kind,'logos');assert.equal(result.hash,result.rawHash);assert.equal(result.distinctHash,true);assert.equal(result.original,true);assert.equal(result.vector,true);assert.equal(result.sameProfileSource,true);assert.equal(result.inUse,true);
  const pdf=await PDFDocument.load(Uint8Array.from(result.pdf));let images=0,forms=0;for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms++;}assert.equal(images,0);assert.ok(forms>0);
 }
});
test('visually identical SVG and PNG remain separate originals while both certificates reuse each exact source',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),vector=new File([svg],'GoogleCoursera.svg',{type:'image/svg+xml'}),vectorData=await a.sourceLogoData(vector),image=new Image();image.src=vectorData;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext('2d').drawImage(image,0,0);const raster=new File([await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))],'GoogleCoursera.png',{type:'image/png'});
  const vectorRow=await a.retainLogoAsset(fixture.context,vector,'icons'),rasterRow=await a.retainLogoAsset(fixture.context,raster,'icons'),pngData=await a.sourceLogoData(raster);
  for(const data of [vectorData,pngData]){const profile={certifications:[{title:'First certificate',logos:{icon:data}},{title:'Second certificate',logos:{icon:data}}]};await a.synchronizeProfileAssets(fixture.context,profile);await a.synchronizeProfileAssets({...fixture.context},profile);}
  return {rows:fixture.rows.length,uploads:fixture.counts.uploads,distinct:vectorRow.id!==rasterRow.id,formats:fixture.rows.map(row=>row.mime_type).sort(),vectorExact:await fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+vectorRow.id).text()===svg,pngExact:await a.assetContentHash(fixture.objects.get('control-center-cv-files/'+fixture.user.id+'/'+rasterRow.id))===await a.assetContentHash(raster),pngUnchanged:pngData===await a.blobData(raster)};
 },svg);assert.deepEqual(result,{rows:2,uploads:2,distinct:true,formats:['image/png','image/svg+xml'],vectorExact:true,pngExact:true,pngUnchanged:true});
});
test('delete usage check recognizes derived SVG in draft, saved and published profiles',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),file=new File(['<?xml version="1.0"?>'+svg],'Original.svg',{type:'image/svg+xml'}),retained=await a.retainLogoAsset(fixture.context,file),row=fixture.rows.find(row=>row.id===retained.id),published={publicPresentation:{brandLogos:{wordmark:await a.sourceLogoData(file)}}};let profiles=[{},published];fixture.context.readProfiles=()=>profiles;
  const linked=await a.profileAssetInUse(fixture.context,row);profiles=[{},{}];const unlinked=await a.profileAssetInUse(fixture.context,row);return {linked,unlinked,files:fixture.objects.size};
 },svg);assert.deepEqual(result,{linked:true,unlinked:false,files:1});
});
test('Equivalent Icon and Logo duplicates can be removed while one original remains protected',async()=>{
 const result=await page.evaluate(async svg=>{
  const a=window.assets,fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),original=new File([svg],'Original.svg',{type:'image/svg+xml'}),copy=new File(['<?xml version="1.0"?>'+svg],'Duplicate.svg',{type:'image/svg+xml'});
  const originals=[original,copy],ids=['96000000-0000-0000-0000-000000000001','96000000-0000-0000-0000-000000000002'];
  for(const [index,file]of originals.entries()){fixture.rows.push({id:ids[index],account_id:fixture.user.id,filename:file.name,mime_type:file.type,asset_kind:index?'icons':'logos',content_sha256:await a.assetContentHash(file)});fixture.objects.set('control-center-cv-files/'+fixture.user.id+'/'+ids[index],file);}
  const profile={certifications:[{title:'One',logos:{icon:await a.sourceLogoData(copy)}},{title:'Two',logos:{icon:await a.sourceLogoData(copy)}}]};fixture.context.readProfiles=()=>[profile];
  const protectedOriginal=await a.profileAssetInUse(fixture.context,fixture.rows[0]),protectedDuplicate=await a.profileAssetInUse(fixture.context,fixture.rows[1]);
  fixture.rows.pop();fixture.objects.delete('control-center-cv-files/'+fixture.user.id+'/'+ids[1]);await a.synchronizeProfileAssets(fixture.context,profile);
  return {protectedOriginal,protectedDuplicate,rows:fixture.rows.length,uploads:fixture.counts.uploads};
 },svg);assert.deepEqual(result,{protectedOriginal:true,protectedDuplicate:false,rows:1,uploads:0});
});
test('uploaded inventory pages exclude mapped exports and retain four stored kinds across three upload tabs',async()=>{
 await page.evaluate(async()=>{
  const fixture=window.createCvAssetFixture(document.querySelector('.control-center-cv')),{client,user,rows}=fixture,baseFrom=client.from.bind(client),exports=new Set();
  for(let i=0;i<57;i++){
   const id=crypto.randomUUID();if(i>=51)exports.add(id);
   rows.push({id,account_id:user.id,filename:'Motivation-'+i+'.pdf',asset_kind:'documents',category:'motivation',mime_type:'application/pdf',byte_size:10,revision:1,public_visible:false});
  }
  for(const kind of ['photos','icons','logos'])rows.push({id:crypto.randomUUID(),account_id:user.id,filename:kind+'.png',asset_kind:kind,category:'document',mime_type:'image/png',byte_size:10,revision:1,public_visible:false});
  window.inventoryFixture={...fixture,exports,calls:[]};
  client.from=table=>{window.inventoryFixture.calls.push(table);return table==='control_center_cv_library_inventory'?baseFrom('control_center_cv_files').in('id',rows.filter(row=>!exports.has(row.id)).map(row=>row.id)):baseFrom(table);};
  const load=window.assets.bindCvLibrary({host:document.querySelector('#library'),client,user,isCurrent:()=>true,e:String,icon:()=>''});await load();
 });
 await page.waitForFunction(()=>document.querySelectorAll('[data-library-list] .control-center-cv-library-entry').length===50);
 await page.locator('[data-library-next]').click();await page.waitForFunction(()=>document.querySelectorAll('[data-library-list] .control-center-cv-library-entry').length===51);
 assert.equal(await page.locator('[data-library-next]').isHidden(),true);
 for(const kind of ['photos','icons']){
  await page.locator(`[data-workspace-tab="${kind}"]`).click();
  await page.waitForFunction(kind=>document.querySelectorAll('[data-library-list] .control-center-cv-library-entry').length===(kind==='icons'?2:1)&&document.querySelector('[data-library-list]').textContent.includes(kind+'.png'),kind);
  if(kind==='icons')assert.match(await page.locator('[data-library-list]').textContent(),/logos\.png/);
 }
 await page.getByRole('tab',{name:'Documents',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('[data-library-list] .control-center-cv-library-entry').length===50);
 const result=await page.evaluate(async()=>{
  const fixture=window.inventoryFixture,linked=await fixture.client.from('control_center_cv_files').select('id').in('id',[...fixture.exports]);
  return {files:fixture.rows.length,exports:linked.data.length,inventoryReads:fixture.calls.filter(table=>table==='control_center_cv_library_inventory').length,status:document.querySelector('[data-library-status]').textContent};
 });
 assert.equal(result.files,60);assert.equal(result.exports,6);assert.ok(result.inventoryReads>=5);assert.equal(result.status,'');
});
