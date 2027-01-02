import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';
import {PDFDocument,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';
import config from '../assets/data/control-center/internal-documents.json' with {type:'json'};
import profileConfig from '../assets/data/control-center/cv.json' with {type:'json'};
import {mkdir,writeFile} from 'node:fs/promises';

let server,browser,page;
before(async()=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {internalDocumentPdf} from './assets/js/layers/control-center/operations/cv-internal-document-pdf.js';
  import {normalizeInternalDocument} from './assets/js/layers/control-center/operations/cv-internal-document-model.js';
  import {internalDocumentLayout} from './assets/js/layers/control-center/operations/cv-internal-document-model.js';
  import {applyInternalDocumentTemplate,detectInternalDocumentTemplate,internalDocumentProfileUrl} from './assets/js/layers/control-center/operations/cv-internal-document-model.js';
  window.documentTemplates={apply:applyInternalDocumentTemplate,detect:detectInternalDocumentTemplate,url:internalDocumentProfileUrl};
  window.normalizeInternalDocument=normalizeInternalDocument;
  window.internalDocumentLayout=internalDocumentLayout;
  import {getDocument,GlobalWorkerOptions,OPS,Util} from 'pdfjs-dist/legacy/build/pdf.mjs';
  import worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
  GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));
  window.generate=async value=>{
   const bytes=await internalDocumentPdf(value),task=getDocument({data:bytes.slice(),isEvalSupported:false});
   try{const pdf=await task.promise,pages=[],images=[],textInk=[];for(let i=1;i<=pdf.numPages;i++){
    const sheet=await pdf.getPage(i);pages.push((await sheet.getTextContent()).items.filter(item=>item.str).map(item=>({text:item.str,x:item.transform[4],y:item.transform[5],width:item.width,height:item.height})));
    const operators=await sheet.getOperatorList(),boxes=[],stack=[];let matrix=[1,0,0,1,0,0];
    operators.fnArray.forEach((op,index)=>{
     if(op===OPS.save)stack.push(matrix.slice());
     else if(op===OPS.restore)matrix=stack.pop();
     else if(op===OPS.transform)matrix=Util.transform(matrix,operators.argsArray[index]);
     else if(op===OPS.paintImageXObject||op===OPS.paintInlineImageXObject){
      const points=[[0,0],[1,0],[0,1],[1,1]].map(([x,y])=>[matrix[0]*x+matrix[2]*y+matrix[4],matrix[1]*x+matrix[3]*y+matrix[5]]);
      boxes.push({left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),bottom:Math.min(...points.map(p=>p[1])),top:Math.max(...points.map(p=>p[1]))});
     }
    });images.push(boxes);
    if(/[\\u0600-\\u06ff]/u.test(value.recipient||'')){
     const viewport=sheet.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const context=canvas.getContext('2d',{willReadFrequently:true});await sheet.render({canvasContext:context,viewport}).promise;
     textInk.push(pages.at(-1).map(item=>{const left=Math.max(0,Math.floor(item.x*2)),top=Math.max(0,Math.floor(viewport.height-(item.y+item.height)*2)),width=Math.min(canvas.width-left,Math.max(1,Math.ceil(item.width*2))),height=Math.min(canvas.height-top,Math.max(1,Math.ceil(item.height*3)));const pixels=context.getImageData(left,top,width,height).data;let count=0;for(let p=0;p<pixels.length;p+=4)if(pixels[p+3]>0&&pixels[p]+pixels[p+1]+pixels[p+2]<600)count++;return count;}));
    }
   }return {bytes:Array.from(bytes),pages,images,textInk};}finally{await task.destroy();}
  };`},bundle:true,write:false,format:'iife',platform:'browser',loader:{'.ttf':'binary','.worker.mjs':'text'}});
 server=createServer((request,response)=>{response.setHeader('Cache-Control','no-store');response.setHeader('Content-Type',request.url==='/bundle.js'?'text/javascript':'text/html');response.end(request.url==='/bundle.js'?bundle.outputFiles[0].contents:'<!doctype html><script src="/bundle.js"></script>');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({headless:true});page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);await page.waitForFunction(()=>typeof window.generate==='function');
});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));});
const generate=value=>page.evaluate(value=>window.generate(value),value);
const normalize=value=>page.evaluate(value=>window.normalizeInternalDocument(value),value);
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5W16UAAAAASUVORK5CYII=';
const subtypes=async bytes=>{
 const pdf=await PDFDocument.load(Uint8Array.from(bytes));return pdf.context.enumerateIndirectObjects().filter(([,object])=>object instanceof PDFRawStream).map(([,object])=>object.dict.get(PDFName.of('Subtype'))?.toString());
};
const content=(pdf,index=0)=>{
 const streams=pdf.getPages()[index].node.Contents();let result='';for(let i=0;i<streams.size();i++)result+=new TextDecoder().decode(decodePDFRawStream(pdf.context.lookup(streams.get(i))).decode());return result;
};
const rules=(pdf,index=0)=>[...content(pdf,index).matchAll(/([\d.+-]+) ([\d.+-]+) m\s+([\d.+-]+) ([\d.+-]+) l\s+S/g)].map(match=>({left:Number(match[1]),y:Number(match[2]),right:Number(match[3]),endY:Number(match[4])}));

test('Persian and mixed-language letters retain shaped selectable text and numeric order',async()=>{
 const fixture={title:'Synthetic multilingual greeting',subject:'نوروز مبارک ۱۴۰۶',recipient:'دوست آزمایشی',body:'سال نو مبارک.\n\nسلام Artan، سال ۱۴۰۶ برای شما پر از شادی باشد.\n\nThank you. Reference 123 stays left to right.',footer:'پایان نامه',layout:{pageNumbers:false}};
 const result=await generate(fixture),extracted=result.pages.flat().map(item=>item.text).join(' ');
 if(process.env.CORRESPONDENCE_EVIDENCE_DIR){const directory=process.env.CORRESPONDENCE_EVIDENCE_DIR;await mkdir(directory,{recursive:true});await writeFile(directory+'/persian-mixed-letter.pdf',Uint8Array.from(result.bytes));await writeFile(directory+'/persian-mixed-text.json',JSON.stringify(result.pages,null,2));}
 assert.match(extracted,/Artan/);assert.match(extracted,/Reference 123/);assert.match(extracted,/سال/);assert.match(extracted,/۱۴۰۶/);
 assert.doesNotMatch(extracted,/[\u0000-\u001f]/u,'character maps must not introduce control characters');
 assert.equal(result.pages.flat().find(item=>item.text.includes('Reference 123')).x,config.defaults.marginLeft,'English paragraphs keep their natural left alignment');
 assert.equal((await subtypes(result.bytes)).includes('/Image'),false,'text must not be rasterized');
 assert.ok(result.textInk[0][0]>20,'the Persian recipient must paint visible glyphs, not only extractable character mappings');
 for(const item of result.pages.flat()){assert.ok(item.x>=config.defaults.marginLeft-1,JSON.stringify(item));assert.ok(item.x+item.width<=config.page.width-config.defaults.marginRight+1,JSON.stringify(item));}
});

test('long Persian letters paginate without clipping or losing mixed-script content',async()=>{
 const body=Array.from({length:90},(_,i)=>`بند ${i+1}: تجربه طراحی و توسعه، همراه با متن فارسی و English reference ${i+1}.`).join('\n\n');
 const result=await generate({body,footer:'پایان نامه',layout:{pageNumbers:false}}),items=result.pages.flat(),extracted=items.map(item=>item.text).join(' ');
 assert.ok(result.pages.length>1);assert.match(extracted,/English reference 90/);assert.doesNotMatch(extracted,/[\u0000-\u001f]/u);
 for(const item of items){assert.ok(item.x>=config.defaults.marginLeft-1);assert.ok(item.x+item.width<=config.page.width-config.defaults.marginRight+1);assert.ok(item.y>=config.defaults.marginBottom-1);}
});

test('Document layouts preserve private content and restore inherited defaults without changing identity',async()=>{
 const result=await page.evaluate(()=>{
  const source={title:'Application',body:'My reviewed letter.',recipient:'Hiring team',contactEmail:'private@example.test',profileUrl:'https://example.test/profile/',signature:'retained',layout:{fontSize:13,logoHeight:50,contactPlacement:'header'}};
  const before=JSON.stringify(source),letter=window.documentTemplates.apply(source,'letter'),custom=window.documentTemplates.detect({...letter,layout:{...letter.layout,marginLeft:55}}),reset=window.documentTemplates.apply(letter,'original');
  return {source,unchanged:before===JSON.stringify(source),letter,custom,reset,detected:window.documentTemplates.detect(letter),original:window.documentTemplates.detect(reset),effective:window.internalDocumentLayout(reset)};
 });
 assert.equal(result.unchanged,true);assert.equal(result.detected,'letter');assert.equal(result.custom,'custom');assert.equal(result.original,'original');
 for(const field of ['title','body','recipient','contactEmail','profileUrl','signature'])assert.equal(result.letter[field],result.source[field]);
 assert.equal(result.letter.layout.logoHeight,50);assert.equal(result.letter.layout.contactPlacement,'header');assert.equal(result.letter.layout.marginLeft,54);assert.equal(result.effective.fontSize,11);assert.equal(Object.hasOwn(result.reset.layout,'titleFont'),false);
 await assert.rejects(page.evaluate(()=>window.documentTemplates.apply({},'unknown')),/Unknown document layout/);
});

test('Private letters export optional HTTPS profile links in the selected position with selectable text',async()=>{
 const url='https://example.test/profile/?name=fixture&ref=1234567890123456';
 for(const profileLinkPlacement of ['none','header','body','footer'])for(const profileLinkClickable of [true,false]){
  const result=await generate({title:'Opportunity letter',category:'cover-letter',recipient:'Hiring team',body:'A reviewed letter with résumé details, not invented claims.',profileUrl:url,profileLinkLabel:'Professional profile',profileLinkClickable,layout:{profileLinkPlacement}}),pdf=await PDFDocument.load(Uint8Array.from(result.bytes));
  const text=result.pages.flat().map(item=>item.text).join(' ');assert.match(text,/résumé/);
  const annotations=pdf.getPages().flatMap(sheet=>(sheet.node.Annots()?.asArray()||[]).map(ref=>pdf.context.lookup(ref).lookup(PDFName.of('A')).lookup(PDFName.of('URI')).decodeText()));
  assert.deepEqual(annotations,profileLinkPlacement!=='none'&&profileLinkClickable?[url]:[]);
  if(profileLinkPlacement==='none')assert.doesNotMatch(text,/Professional profile|example\.test/);else assert.match(text,/Professional profile/);
  if(profileLinkPlacement!=='none'&&!profileLinkClickable)assert.match(text,/example\.test/);
 }
 for(const profileUrl of ['javascript:alert(1)','http://example.test','https://user:secret@example.test/','https://example.test/\nInjected','https://example.test\\path','https://example.test:0','https://example.test.','https://-example.test'])await assert.rejects(generate({body:'Letter',profileUrl}),/HTTPS professional profile URL/);
});

test('optional letter customizations remain sparse, bounded and independent of legacy defaults',async()=>{
 const legacy=await normalize({body:'Legacy',layout:{fontSize:14,headerAlignment:'right'}});
 for(const {flag} of Object.values(config.fieldOptions))assert.equal(Object.hasOwn(legacy,flag),false);
 for(const field of Object.keys(config.customization.textLimits))assert.equal(Object.hasOwn(legacy,field),false);
 const derived=await page.evaluate(value=>window.internalDocumentLayout(value),legacy);
 assert.equal(derived.titleFontSize,14);assert.equal(derived.subjectFontSize,14);assert.equal(derived.dateFontSize,14);assert.equal(derived.dateAlignment,'right');assert.equal(derived.contactPlacement,'none');
 assert.deepEqual(await normalize(legacy),legacy);
 for(const [field,[minimum,maximum]] of Object.entries(config.customization.ranges)){
  assert.equal((await normalize({layout:{[field]:minimum-1}})).layout[field],minimum);
  assert.equal((await normalize({layout:{[field]:maximum+1}})).layout[field],maximum);
  for(const invalid of ['12',null,true,NaN])assert.equal(Object.hasOwn((await normalize({layout:{[field]:invalid}})).layout,field),false);
 }
 for(const {flag} of Object.values(config.fieldOptions)){
  for(const checked of [false,true])assert.equal((await normalize({[flag]:checked}))[flag],checked);
  assert.equal(Object.hasOwn(await normalize({[flag]:'true'}),flag),false);
 }
 for(const field of config.customization.fonts){
  for(const {id} of profileConfig.presentation.fonts)assert.equal((await normalize({layout:{[field]:id}})).layout[field],id);
  assert.equal(Object.hasOwn((await normalize({layout:{[field]:'toString'}})).layout,field),false);
 }
 for(const field of config.customization.alignments)for(const {id} of config.alignments)assert.equal((await normalize({layout:{[field]:id}})).layout[field],id);
 for(const {id} of config.customization.placements)assert.equal((await normalize({layout:{contactPlacement:id}})).layout.contactPlacement,id);
 assert.equal(Object.hasOwn((await normalize({layout:{contactPlacement:'public'}})).layout,'contactPlacement'),false);
 for(const [field,max] of Object.entries(config.customization.textLimits))assert.equal((await normalize({[field]:'x'.repeat(max+1)}))[field].length,max);
});

test('field label switches use section-specific labels without exposing category in old letters',async()=>{
 const value={title:'Application',body:'Letter body',subject:'New position',recipient:'Hiring manager',category:'reference',layout:{pageNumbers:false}};
 const legacy=(await generate(value)).pages.flat().map(item=>item.text);
 assert.ok(legacy.includes('New position'));assert.ok(legacy.includes('Hiring manager'));assert.ok(!legacy.includes('Reference letter'));
 const labelled=(await generate({...value,showSubjectLabel:true,showRecipientLabel:true,showCategoryLabel:true})).pages.flat().map(item=>item.text);
 assert.ok(labelled.includes('Subject: New position'));assert.ok(labelled.includes('Recipient: Hiring manager'));assert.ok(labelled.includes('Type: Reference letter'));
 const plain=(await generate({...value,showSubjectLabel:false,showRecipientLabel:false,showCategoryLabel:false})).pages.flat().map(item=>item.text);
 assert.ok(plain.includes('Reference letter'));assert.ok(plain.includes('New position'));assert.ok(!plain.some(line=>line.startsWith('Type:')));
});

test('letter title, subject and date use independent fonts, sizes, date alignment and opacity',async()=>{
 const generated=await generate({title:'Application',subject:'A subject',body:'Body stays small.',showDate:true,date:'2026-12-26',layout:{titleFont:'noto',titleFontSize:25,subjectFontSize:18,dateFontSize:15,dateAlignment:'right',dateOpacity:40,fontSize:10,pageNumbers:false}});
 const find=text=>generated.pages.flat().find(item=>item.text===text),title=find('Application'),subject=find('A subject'),date=find('2026-12-26'),body=find('Body stays small.');
 assert.ok(title.height>subject.height);assert.ok(subject.height>body.height);assert.ok(date.height>body.height);
 assert.ok(Math.abs(date.x+date.width-(config.page.width-config.defaults.marginRight))<0.1);assert.equal(body.x,config.defaults.marginLeft);
 const pdf=await PDFDocument.load(Uint8Array.from(generated.bytes));
 assert.ok(pdf.context.enumerateIndirectObjects().some(([,object])=>object.toString().includes('/ca 0.4')),'date opacity is encoded in the PDF');
});

test('manual contacts obey placement, repeat in the footer and reserve body space on every page',async()=>{
 const value={title:'Private letter',body:Array.from({length:100},(_,i)=>'Contact layout body line '+i).join('\n'),contactEmail:'staff@example.test',contactPhone:'+385 01 234 567',footer:'Document footer',layout:{contactFontSize:16,contactAlignment:'right',contactOpacity:60}};
 const hidden=await generate(value);assert.ok(!hidden.pages.flat().some(item=>item.text==='staff@example.test'));
 for(const placement of ['header','footer','both']){
  const generated=await generate({...value,layout:{...value.layout,contactPlacement:placement}});
  for(const [index,items] of generated.pages.entries()){
   const emails=items.filter(item=>item.text==='staff@example.test'),expected=(placement!=='header'?1:0)+(index===0&&placement!=='footer'?1:0);assert.equal(emails.length,expected);
   for(const email of emails)assert.ok(Math.abs(email.x+email.width-(config.page.width-config.defaults.marginRight))<0.1);
   if(placement!=='header'){
    const footerEmail=emails.at(-1),body=items.filter(item=>item.text.startsWith('Contact layout body line'));
    assert.ok(body.every(item=>item.y>footerEmail.y+footerEmail.height));
   }
  }
 }
 await assert.rejects(()=>generate({...value,contactEmail:'x'.repeat(321)}),/exceeds its supported length/);
});

test('model projects exact content/layout keys and returns independent configuration defaults',async()=>{
 const expected={...Object.fromEntries(Object.keys(config.limits).map(key=>[key,''])),category:config.categories[0].id,date:'',showDate:false,logo:'',includeSignature:false,signature:'',layout:config.defaults};
 for(const value of [undefined,null,[],42,'text',{}, {unknown:'discard',layout:{unknown:1}}])assert.deepEqual(await normalize(value),expected);
 const result=await normalize({body:'  Draft body  ',title:'  Draft  ',category:config.categories.at(-1).id,layout:{...config.defaults,unknown:true},unknown:true});
 assert.deepEqual(Object.keys(result).sort(),Object.keys(expected).sort());assert.deepEqual(Object.keys(result.layout).sort(),Object.keys(config.defaults).sort());
 assert.equal(result.body,'Draft body');assert.equal(result.title,'Draft');assert.equal(result.category,config.categories.at(-1).id);
 assert.deepEqual(await page.evaluate(()=>{const first=window.normalizeInternalDocument();first.layout.fontSize=-1;return window.normalizeInternalDocument().layout;}),config.defaults);
 for(const [field,limit] of Object.entries(config.limits))assert.equal((await normalize({[field]:'x'.repeat(limit+1)}))[field].length,limit);
});

test('model rejects invalid ISO dates and image-string formats and requires literal boolean opt-ins',async()=>{
 for(const date of ['2026-02-29','2026-02-30','2026-13-01','2026-00-01','2026-12-00','26-12-22','2026-1-02','2026-12-22T00:00:00Z',' 2026-12-22',42,null])assert.equal((await normalize({date})).date,'');
 for(const date of ['2024-02-29','2026-12-22'])assert.equal((await normalize({date})).date,date);
 for(const signature of [null,12,'garbage','data:image/png;base64,'+image,'iVBORw0KGgo!','iVBORw0KGgo'+'A'.repeat(350000)])assert.equal((await normalize({signature})).signature,'');
 for(const logo of [null,12,'garbage','data:image/jpeg;base64,AAAA','data:image/png;base64,???','data:image/svg+xml;base64,bm90LXN2Zw=='])assert.equal((await normalize({logo})).logo,'');
 assert.equal((await normalize({signature:image})).signature,image);assert.equal((await normalize({logo:'data:image/png;base64,'+image})).logo,'data:image/png;base64,'+image);
 for(const flag of [undefined,false,1,'true',null]){const value=await normalize({showDate:flag,includeSignature:flag});assert.equal(value.showDate,false);assert.equal(value.includeSignature,false);}
 const enabled=await normalize({showDate:true,includeSignature:true});assert.equal(enabled.showDate,true);assert.equal(enabled.includeSignature,true);
});

test('model clamps numeric ranges and accepts only registered fonts, alignments and page-number booleans',async()=>{
 for(const [field,[minimum,maximum]] of Object.entries(config.ranges)){
  assert.equal((await normalize({layout:{[field]:minimum-1}})).layout[field],minimum);
  assert.equal((await normalize({layout:{[field]:maximum+1}})).layout[field],maximum);
  const middle=(minimum+maximum)/2;assert.equal((await normalize({layout:{[field]:middle}})).layout[field],middle);
  for(const invalid of [NaN,Infinity,-Infinity,null,'42',true])assert.equal((await normalize({layout:{[field]:invalid}})).layout[field],config.defaults[field]);
 }
 for(const {id} of profileConfig.presentation.fonts)assert.equal((await normalize({layout:{font:id}})).layout.font,id);
 for(const font of ['unknown','toString','__proto__',null,42])assert.equal((await normalize({layout:{font}})).layout.font,config.defaults.font);
 for(const alignment of ['left','center','right'])for(const field of ['headerAlignment','footerAlignment'])assert.equal((await normalize({layout:{[field]:alignment}})).layout[field],alignment);
 const invalid=await normalize({layout:{headerAlignment:'justify',footerAlignment:'LEFT',pageNumbers:'false'}});assert.equal(invalid.layout.headerAlignment,config.defaults.headerAlignment);assert.equal(invalid.layout.footerAlignment,config.defaults.footerAlignment);assert.equal(invalid.layout.pageNumbers,config.defaults.pageNumbers);
 assert.equal((await normalize({layout:{pageNumbers:false}})).layout.pageNumbers,false);
 for(const logoPosition of ['left','center','right'])assert.equal((await normalize({layout:{logoPosition,headerAlignment:'right'}})).layout.logoPosition,logoPosition);
 for(const logoPosition of [undefined,null,'invalid'])assert.equal((await normalize({layout:{logoPosition,headerAlignment:'right'}})).layout.logoPosition,'right');
 for(const field of ['headerDivider','footerDivider']){assert.equal((await normalize({layout:{[field]:true}})).layout[field],true);for(const invalid of ['true',1,null])assert.equal((await normalize({layout:{[field]:invalid}})).layout[field],config.defaults[field]);}
});

test('model rejects PNG-looking strings, malformed headers and oversized signature dimensions',async()=>{
 assert.equal((await normalize({signature:'iVBORw0KGgoAAAAA'})).signature,'');
 assert.equal((await normalize({logo:'data:image/png;base64,bm90LXBuZw=='})).logo,'');
 const original=Buffer.from(image,'base64'),invalid=[original.subarray(0,20),original.subarray(0,-12)];
 for(const offset of [0,8,12,original.length-1]){const bytes=Buffer.from(original);bytes[offset]^=255;invalid.push(bytes);}
 for(const offset of [16,20]){const bytes=Buffer.from(original);bytes.writeUInt32BE(0,offset);invalid.push(bytes);}
 for(const bytes of invalid){const encoded=bytes.toString('base64'),value=await normalize({signature:encoded,logo:'data:image/png;base64,'+encoded});assert.equal(value.signature,'');assert.equal(value.logo,'');}
 for(const [offset,dimension] of [[16,2001],[20,1001]]){const bytes=Buffer.from(original);bytes.writeUInt32BE(dimension,offset);assert.equal((await normalize({signature:bytes.toString('base64')})).signature,'');}
});

test('model fails closed for SVG when DOMParser is unavailable',async()=>{
 const logo='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7 9"><path d="M0 0H7V9Z"/></svg>').toString('base64');
 const result=await page.evaluate(logo=>{const parser=window.DOMParser;try{window.DOMParser=undefined;return window.normalizeInternalDocument({logo}).logo;}finally{window.DOMParser=parser;}},logo);
 assert.equal(result,'');
});

test('full selectable body wraps across A4 pages within configured margins, with repeated footer and numbers',async()=>{
 const body=Array.from({length:140},(_,i)=>`Line ${i+1}: Caf\u00e9 complete selectable text with a long token ${'abcdef'.repeat(20)} and its ending.`).join('\n\n');
 const value={title:'Internal reference',category:'reference',subject:'Complete text',sender:'Sender',recipient:'Recipient',date:'2026-12-22',showDate:true,body,footer:'Private document\nReview copy',layout:{marginLeft:60,marginRight:64,marginTop:70,marginBottom:66,fontSize:12,footerAlignment:'right'}};
 const {bytes,pages}=await generate(value),pdf=await PDFDocument.load(Uint8Array.from(bytes));assert(pages.length>3);
 const all=pages.flat().map(item=>item.text).join('');
 assert(all.includes('2026-12-22'));for(const field of ['title','subject','sender','recipient'])assert(all.includes(value[field]));
 const bodyOnly=pages.flat().filter(item=>!['Private document','Review copy'].includes(item.text)&&!/^\d+ \/ \d+$/.test(item.text)).map(item=>item.text).join('');
 assert(bodyOnly.replace(/\s/g,'').endsWith(body.replace(/\s/g,'')),'All body characters, including long token endings, must survive pagination');
 pages.forEach((items,index)=>{
  assert.deepEqual(pdf.getPages()[index].getSize(),config.page);
  assert(items.some(item=>item.text==='Private document'));assert(items.some(item=>item.text==='Review copy'));assert(items.some(item=>item.text===`${index+1} / ${pages.length}`));
  for(const item of items){assert(item.x>=60-.1);assert(item.x+item.width<=config.page.width-64+.1);assert(item.y>=66-.1);assert(item.y+item.height<=config.page.height-70+1);}
 });
});

test('SVG logos remain vector Forms and signatures require explicit true',async()=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 30"><path d="M0 0H120V30H0Z"/></svg>',logo='data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
 for(const includeSignature of [undefined,false,'true']){
  const {bytes,pages}=await generate({title:'Vector document',body:'Readable body',logo,signature:'invalid ignored payload',signerName:'Hidden signer',includeSignature});
  const types=await subtypes(bytes);assert(types.includes('/Form'));assert(!types.includes('/Image'));assert(!pages.flat().some(item=>item.text==='Hidden signer'));
 }
 const {bytes,pages}=await generate({body:'With artwork',includeSignature:true,signature:image,signerName:'Visible signer'});
 assert((await subtypes(bytes)).includes('/Image'));assert(pages.flat().some(item=>item.text==='Visible signer'));
 await assert.rejects(generate({body:'Content',includeSignature:true,signature:'data:image/png;base64,'+image}),/raw PNG base64/);
 await assert.rejects(generate({body:'Content',includeSignature:true}),/requires raw PNG/);
 await assert.rejects(generate({body:'Content',includeSignature:true,signature:'iVBORw0KGgoAAAAA'}),/PNG|image|undefined|invalid/i);
 await assert.rejects(generate({body:'Content',logo:'data:image/svg+xml;base64,bm90LXN2Zw=='}),/valid PNG or SVG/);
 await assert.rejects(generate({body:'Content',logo:'data:image/png;base64,bm90LXBuZw=='}));
});

test('bounds normalize defensively, PNG logo is supported and optional date and numbers stay off',async()=>{
 const {pages,bytes}=await generate({body:'Bounded content',logo:'data:image/png;base64,'+image,date:'invalid hidden date',showDate:false,layout:{marginLeft:-999,marginRight:Infinity,marginTop:999,marginBottom:null,font:'toString',fontSize:'bad',logoHeight:999,footerAlignment:'invalid',pageNumbers:false}});
 assert.equal(pages.length,1);assert((await subtypes(bytes)).includes('/Image'));assert.deepEqual(pages[0].map(item=>item.text),['Bounded content']);assert.equal(pages[0][0].x,config.ranges.marginLeft[0]);
 await assert.rejects(generate({body:'Content',showDate:true,date:'2026-02-30'}),/valid YYYY-MM-DD/);
 await assert.rejects(generate({body:'Content',footer:'F\n'.repeat(200)}),/no room/);
 for(const value of [null,{}, {body:' \n\t '}])await assert.rejects(generate(value),/body is required/);
});

test('large headers paginate without losing body and over-limit source text is rejected, not truncated',async()=>{
 const recipient='Recipient\n'.repeat(95).trim(),body='First body line\nLast body line';
 const {pages}=await generate({recipient,body,footer:'Footer on every page'});
 assert(pages.length>1);const items=pages.flat().map(item=>item.text);
 assert.equal(items.filter(item=>item==='Recipient').length,95);assert(items.includes('First body line'));assert(items.includes('Last body line'));
 for(const sheet of pages)assert(sheet.some(item=>item.text==='Footer on every page'));
 for(const field of ['body','footer','recipient','title'])await assert.rejects(generate({body:'Required body',[field]:'X'.repeat(41000)}),/exceeds its supported length/);
});

test('all shared font choices export selectable text and large signature blocks paginate safely',async()=>{
 for(const font of ['noto','liberation','noto-serif','liberation-bold','liberation-italic','noto-mono','noto-display','noto-serif-display']){
  const {pages}=await generate({body:'Shared typeface text',layout:{font,pageNumbers:false}});assert.equal(pages.flat().map(item=>item.text).join(''),'Shared typeface text');
 }
 const {pages}=await generate({body:'Body line\n'.repeat(80),includeSignature:true,signature:image,signerName:'Final signer',footer:'Footer',layout:{signatureHeight:80,marginBottom:90,fontSize:16}});
 assert(pages.length>1);assert(pages.at(-1).some(item=>item.text==='Final signer'));for(const items of pages)assert(items.some(item=>item.text==='Footer'));
});

test('CRLF, blank lines, tabs and long words retain their order and line spacing',async()=>{
 const {pages}=await generate({body:'First\r\n\r\nSecond\rThird\nFourth\tword\n'+'LongToken'.repeat(30)+'\nLast',layout:{pageNumbers:false}});
 const items=pages.flat(),find=text=>items.find(item=>item.text===text),lineHeight=config.defaults.fontSize*config.spacing.lineHeight;
 assert.equal(find('First').y-find('Second').y,2*lineHeight);assert.equal(find('Second').y-find('Third').y,lineHeight);
 const text=items.map(item=>item.text).join('').replace(/\s/g,'');assert.equal(text,'FirstSecondThirdFourthword'+'LongToken'.repeat(30)+'Last');
});

test('non-breaking spaces preserve the separation between words',async()=>{
 const {pages}=await generate({body:'Alpha\u00a0Beta',layout:{pageNumbers:false}});
 assert.match(pages.flat().map(item=>item.text).join(''),/Alpha\s+Beta/);
});

test('signature image stays inside margins and on the same page as its signer name',async()=>{
 const value={body:'Body line\n'.repeat(20),includeSignature:true,signature:image,signerName:'Final signer',footer:'Footer',layout:{fontSize:16,signatureHeight:80,marginTop:90,marginBottom:90}};
 const {bytes,pages,images}=await generate(value),pdf=await PDFDocument.load(Uint8Array.from(bytes));
 const imagePages=pdf.getPages().map((sheet,index)=>{
  const resources=sheet.node.Resources().lookup(PDFName.of('XObject'));if(!resources)return -1;
  return resources.keys().some(key=>resources.lookup(key).dict?.get(PDFName.of('Subtype'))===PDFName.of('Image'))?index:-1;
 }).filter(index=>index>=0);
 assert.equal(imagePages.length,1);
 assert.equal(images.flat().length,1);for(const box of images.flat()){assert(box.left>=config.defaults.marginLeft);assert(box.right<=config.page.width-config.defaults.marginRight);assert(box.bottom>=90);assert(box.top<=config.page.height-90);}
 for(const items of pages)for(const item of items){assert(item.x>=config.defaults.marginLeft-.1);assert(item.x+item.width<=config.page.width-config.defaults.marginRight+.1);assert(item.y>=90-.1);assert(item.y+item.height<=config.page.height-90+1);}
 assert.equal(imagePages[0],pages.findIndex(items=>items.some(item=>item.text==='Final signer')));
 assert.equal(imagePages[0],1,'The complete signature block must move to the next page');
 const multiline=await generate({...value,signerName:'First name\nSecond name\nThird name'}),signaturePage=multiline.images.findIndex(images=>images.length);
 for(const name of ['First name','Second name','Third name'])assert(multiline.pages[signaturePage].some(item=>item.text===name));
 await assert.rejects(generate({...value,signerName:'N\n'.repeat(90)}),/exceeds the available page height/);
});

test('PNG and SVG logo positions are independent of header alignment and remain within margins',async()=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 30"><path d="M0 0H120V30H0Z"/></svg>';
 for(const logo of ['data:image/png;base64,'+image,'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')])for(const logoPosition of ['left','center','right']){
  const {bytes,pages}=await generate({logo,sender:'Aligned sender',body:'Body stays left.',layout:{logoPosition,headerAlignment:'right',marginLeft:60,marginRight:64}}),pdf=await PDFDocument.load(Uint8Array.from(bytes));
  const transform=content(pdf).match(/1 0 0 1 ([\d.+-]+) ([\d.+-]+) cm/);assert(transform,'Logo placement must use the shared artwork translation');
  const x=Number(transform[1]),y=Number(transform[2]),height=config.defaults.logoHeight,logoWidth=logo.includes('svg+xml')?height*4:height,usable=config.page.width-60-64;
  const expected=60+(logoPosition==='right'?usable-logoWidth:logoPosition==='center'?(usable-logoWidth)/2:0);assert(Math.abs(x-expected)<.01);assert(x>=60);assert(x+logoWidth<=config.page.width-64+.01);assert(y>=config.defaults.marginBottom);assert(y+height<=config.page.height-config.defaults.marginTop+.01);
  const sender=pages.flat().find(item=>item.text==='Aligned sender');assert(Math.abs(sender.x+sender.width-(config.page.width-64))<.1);assert.equal(pages.flat().find(item=>item.text==='Body stays left.').x,60);
 }
});

test('optional header and footer dividers use configured width/opacity and preserve multipage content margins',async()=>{
 const body=Array.from({length:110},(_,i)=>'Divider body line '+(i+1)).join('\n'),footer='First footer row\nSecond footer row',subject='Header metadata';
 const value={body,footer,subject,layout:{headerDivider:true,footerDivider:true,marginTop:72,marginBottom:72,marginLeft:60,marginRight:64}};
 const {bytes,pages}=await generate(value),pdf=await PDFDocument.load(Uint8Array.from(bytes));assert(pages.length>1);assert(pages.flat().some(item=>item.text==='Divider body line 110'));
 pages.forEach((items,index)=>{
  const lines=rules(pdf,index);assert.equal(lines.length,index===0?2:1);
  for(const line of lines){assert.equal(line.left,60);assert.equal(line.right,config.page.width-64);assert.equal(line.y,line.endY);assert(line.y-config.spacing.dividerWidth/2>=72);assert(line.y+config.spacing.dividerWidth/2<=config.page.height-72);}
  const footerRule=lines.at(-1),footerText=items.filter(item=>/footer row|^\d+ \/ \d+$/.test(item.text));assert.equal(footerText.length,3);assert(footerRule.y>Math.max(...footerText.map(item=>item.y+item.height)));
  for(const item of items.filter(item=>/^Divider body line/.test(item.text))){assert(item.y>footerRule.y+config.spacing.dividerGap);assert(item.x>=60);assert(item.x+item.width<=config.page.width-64+.1);}
  if(index===0){assert(items.find(item=>item.text===subject).y>lines[0].y);assert(items.find(item=>item.text==='Divider body line 1').y<lines[0].y);}
  assert(content(pdf,index).includes(config.spacing.dividerWidth+' w'));
  const states=pdf.getPages()[index].node.Resources().lookup(PDFName.of('ExtGState'));assert(states.keys().some(key=>states.lookup(key).lookup(PDFName.of('CA'))?.asNumber()===config.spacing.dividerOpacity));
 });
 const plain=await generate({...value,layout:{...value.layout,headerDivider:false,footerDivider:false}}),plainPdf=await PDFDocument.load(Uint8Array.from(plain.bytes));for(let i=0;i<plainPdf.getPageCount();i++)assert.equal(rules(plainPdf,i).length,0);
 const emptyFooter=await generate({body:'No footer text',layout:{footerDivider:true,pageNumbers:false}});assert.equal(rules(await PDFDocument.load(Uint8Array.from(emptyFooter.bytes))).length,1);
});
