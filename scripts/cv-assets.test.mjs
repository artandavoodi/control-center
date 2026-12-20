import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';
import {PDFDocument,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';

let server,browser,page;
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><defs><linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient></defs><path fill="url(#g)" d="M0 0H200V60H0Z"/></svg>';
before(async()=>{
 const root=new URL('../',import.meta.url).pathname,base='./assets/js/layers/control-center/operations/';
 const bundle=await build({stdin:{contents:`import * as codec from '${base}cv-asset-codec.js';import * as library from '${base}cv-asset-library.js';import * as logos from '${base}cv-logo.js';import * as brands from '${base}cv-brand-assets.js';import {logoSvg} from '${base}shared/logo-asset.js';import {embedVectorLogo} from '${base}cv-pdf-vector.js';import {cvPdf} from '${base}cv-pdf.js';import {bindCvLibrary} from '${base}cv-library.js';import {PDFDocument} from 'pdf-lib';import {getDocument,GlobalWorkerOptions} from 'pdfjs-dist/legacy/build/pdf.mjs';import worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';window.inspectAssetPdf=async bytes=>{const url=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));GlobalWorkerOptions.workerSrc=url;const task=getDocument({data:new Uint8Array(bytes),isEvalSupported:false});try{const pdf=await task.promise,pages=[];for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);pages.push((await page.getTextContent()).items.map(item=>({text:item.str,x:item.transform[4],y:item.transform[5]})));}return pages;}finally{await task.destroy();URL.revokeObjectURL(url);}};window.assets={...codec,...library,...logos,...brands,logoSvg,embedVectorLogo,cvPdf,PDFDocument,bindCvLibrary};`,resolveDir:root},bundle:true,format:'iife',platform:'browser',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'worker-text',setup(b){b.onLoad({filter:/pdf\.worker\.mjs$/},async a=>({contents:await readFile(a.path,'utf8'),loader:'text'}));}}],write:false});
 server=createServer((req,res)=>{if(req.url==='/test.js'){res.setHeader('content-type','text/javascript');res.end(bundle.outputFiles[0].contents);}else res.end('<!doctype html><div class="control-center-cv"><div id="library"></div><div id="logo"></div></div><script src="/test.js"></script>');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));browser=await chromium.launch({headless:true});page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.assets);
});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));});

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
test('full profile PDF renders SVG name and entry logos without rasterization',async()=>{
 const downloading=page.waitForEvent('download');
 await page.evaluate(async svg=>{const a=window.assets,data=await a.sourceLogoData(new File([svg],'logo.svg',{type:'image/svg+xml'}));const bytes=await a.cvPdf({display_name:'Asset test',first_name:'Asset',last_name:'Test',presentation:{useNameLogo:true,nameLogoRole:'wordmark',brandLogoRole:'wordmark',brandLogos:{wordmark:data},logoData:data},experience:[{title:'Designer',organization:'Company',logos:{icon:data}}]},[{id:'experience',label:'Experience'}]);const link=document.createElement('a');link.download='Vector-profile.pdf';link.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);},svg);
 const download=await downloading,chunks=[];for await(const chunk of await download.createReadStream())chunks.push(chunk);
 assert.equal(download.suggestedFilename(),'Vector-profile.pdf');
 const pdf=await PDFDocument.load(Buffer.concat(chunks));let forms=0,images=0;for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms++;}assert.ok(forms>0);assert.equal(images,0);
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
  const a=window.assets,rows=[],objects=new Map(),user={id:'96000000-0000-0000-0000-000000000091'},client={auth:{getUser:async()=>({data:{user}})},storage:{from:()=>({upload:async(path,file)=>{objects.set(path,file);return {};},download:async path=>({data:objects.get(path)})})}},context={client,user,isCurrent:()=>true,host:document.querySelector('.control-center-cv')};
  client.from=()=>({insert:row=>({select:()=>({single:async()=>{const data={...row,id:'96000000-0000-0000-0000-000000000093'};rows.push(data);return {data};}})}),select:()=>{const chain={eq:()=>chain,in:()=>chain,order:()=>chain,range:async()=>({data:rows})};return chain;}});
  const file=new File([svg],'My logo.svg',{type:'image/svg+xml'});await a.retainLogoAsset(context,file);const available=await a.listLogoAssets(context),reused=await a.downloadLogoAsset(context,available[0]);let foreign=false;try{a.assetPath(user,{id:'96000000-0000-0000-0000-000000000093',account_id:'other'});}catch{foreign=true;}user.id='changed';let changed=false;try{await a.verifyAssetOwner({...context,user:{id:'96000000-0000-0000-0000-000000000091'}});}catch{changed=true;}
  return {count:rows.length,text:await reused.text(),foreign,changed,kind:rows[0].asset_kind};
 },svg);assert.equal(result.count,1);assert.equal(result.text,svg);assert.equal(result.kind,'logos');assert.equal(result.foreign,true);assert.equal(result.changed,true);
});
test('registered availability excludes empty vectors and all supplied artwork has shapes',async()=>{
 const config=JSON.parse(await readFile(new URL('../assets/data/control-center/cv.json',import.meta.url)));
 for(const asset of config.library.brandAssets){const text=await readFile(new URL('../registry/icons/source/'+asset.path,import.meta.url),'utf8');if(asset.available){assert.match(text,/<(?:path|polygon|rect|circle)\b/);assert.doesNotMatch(text,/data-artwork-status=["']pending/);await page.evaluate(async text=>window.assets.logoSvg(text).text(),text);}else assert.doesNotMatch(text,/<(?:path|polygon|rect|circle)\b/);}
 assert.equal((await page.evaluate(()=>window.assets.registeredBrandAssets())).length,4);
});
test('new opaque or invisible artwork is rejected, without converting PNG to vectors',async()=>{
 const results=await page.evaluate(async()=>{
  const a=window.assets,canvas=document.createElement('canvas');canvas.width=canvas.height=2;const context=canvas.getContext('2d');context.fillRect(0,0,2,2);const png=await (await fetch(canvas.toDataURL())).blob();let opaque=false,invisible=false;
  try{await a.safeLogoFile(new File([png],'opaque.png',{type:'image/png'}));}catch{opaque=true;}
  try{await a.safeLogoFile(new File(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="none" d="M0 0H10V10Z"/></svg>'],'empty.svg',{type:'image/svg+xml'}));}catch{invisible=true;}
  return {opaque,invisible};
 });assert.deepEqual(results,{opaque:true,invisible:true});
});
test('library tabs retain categories, save originals and reuse them through the shared logo chooser',async()=>{
 await page.evaluate(()=>{
  const a=window.assets,rows=[],objects=new Map(),user={id:'96000000-0000-0000-0000-000000000091'},client={auth:{getUser:async()=>({data:{user}})},storage:{from:()=>({upload:async(path,file)=>{objects.set(path,file);return {};},download:async path=>({data:objects.get(path)})})}};
  client.from=()=>({insert:row=>({select:()=>({single:async()=>{const data={...row,account_id:user.id,id:'96000000-0000-0000-0000-000000000093'};rows.push(data);return {data};}})}),select:()=>{const filters=[];const chain={eq:(key,value)=>{filters.push([key,value]);return chain;},in:()=>chain,order:()=>chain,range:async()=>({data:rows.filter(row=>filters.every(([key,value])=>row[key]===value))}),limit:async()=>({data:rows})};return chain;}});
  window.assetTestRows=rows;window.openAssetLibrary=a.bindCvLibrary({host:document.querySelector('#library'),client,user,isCurrent:()=>true,e:value=>String(value).replace(/[&<>"']/g,''),icon:()=>''});window.openAssetLibrary();
  a.bindCvLogo({entry:document.querySelector('#logo'),icon:()=>'',changed:()=>{},status:document.createElement('p')});
 });
 await page.getByRole('tab',{name:'Logos',exact:true}).click();
 await page.locator('[data-library-file]').setInputFiles({name:'Reusable.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 await page.waitForFunction(()=>window.assetTestRows.length===1&&document.querySelector('[data-library-list]').textContent.includes('Reusable.svg'));
 await page.getByRole('button',{name:'Logo',exact:true}).click();await page.getByRole('button',{name:'Add from library',exact:true}).click();await page.getByRole('button',{name:'Reusable.svg · Vector SVG',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#logo').dataset.cvLogo?.startsWith('data:image/svg+xml;'));
 assert.equal(await page.evaluate(()=>window.assetTestRows.length),1);
 assert.equal(await page.evaluate(()=>document.querySelector('[data-library-category]').options.length),6);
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
test('PDF icon role uses an 18–54 pt bound independently of other logo roles',async()=>{
 const position=async iconLogoScale=>page.evaluate(async({svg,iconLogoScale})=>{
  const a=window.assets,data=await a.sourceLogoData(new File([svg],'icon.svg',{type:'image/svg+xml'}));const bytes=await a.cvPdf({display_name:'Icon sizing',presentation:{iconLogoScale,symbolLogoScale:200,wordmarkLogoScale:200,logoCompanyGap:0},experience:[{title:'Designer',organization:'Company',logos:{icon:data}}]},[{id:'experience',label:'Experience'}]);return (await window.inspectAssetPdf(bytes)).flat().find(item=>item.text==='Company').x;
 },{svg,iconLogoScale});
 assert.equal(await position(100),48+18);assert.equal(await position(300),48+54);assert.equal(await position(50),48+18);assert.equal(await position(500),48+54);
});
