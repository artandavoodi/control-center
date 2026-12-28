import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {PDFDocument,PDFRawStream,PDFName,decodePDFRawStream} from 'pdf-lib';
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:new URL('../../',import.meta.url).pathname,contents:`import {cvPdfIcons} from './assets/js/layers/control-center/operations/cv-pdf-assets.js';import {cvPdf} from './assets/js/layers/control-center/operations/cv-pdf.js';window.vectorProfilePdf=async()=>{const cv={display_name:'Vector icons',email:'icons@example.test',phone:'+38512345678',location:'Zagreb',pdf_personal_details:{nationality:'IR',age:'34'},links:[{platform:'linkedin',label:'LinkedIn',url:'https://www.linkedin.com/in/example/'}],certifications:[{title:'Certificate',organization:'Issuer',url:'https://example.test/'}]},iconImages=await cvPdfIcons(cv,{iconsColor:'#123456'},document);return {formats:Object.values(iconImages).map(data=>data.slice(0,26)),bytes:Array.from(await cvPdf(cv,[{id:'certifications',label:'Certifications'}],{iconImages}))};};`},bundle:true,format:'iife',write:false,loader:{'.ttf':'binary','.css':'text'}});source=result.outputFiles[0].text;
});
test('Shared PDF icons retain vector paths, assigned colour and untinted nationality artwork',async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addScriptTag({content:source});
 const result=await page.evaluate(()=>window.vectorProfilePdf());expect(result.formats.length).toBeGreaterThan(4);expect(result.formats.every(type=>type==='data:image/svg+xml;base64,')).toBe(true);
 const pdf=await PDFDocument.load(Uint8Array.from(result.bytes));let images=0,forms=0,operators='';
 for(const [,object]of pdf.context.enumerateIndirectObjects())if(object instanceof PDFRawStream){if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))images++;if(object.dict.get(PDFName.of('Subtype'))===PDFName.of('Form'))forms++;operators+=new TextDecoder().decode(decodePDFRawStream(object).decode());}
 expect(images).toBe(0);expect(forms).toBeGreaterThan(4);expect(operators).toMatch(/0\.070588\d* 0\.203921\d* 0\.337254\d* (?:scn|rg)/);expect(operators).toMatch(/0\.192156\d* 0\.607843\d* 0\.258823\d* (?:scn|rg)/);expect(operators).toMatch(/\bBT\b/);
});
