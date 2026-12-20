import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {bindCvLayoutEditor} from './assets/js/layers/control-center/operations/cv-layout.js';
  import {normalizeCvPresentation} from './assets/js/layers/control-center/operations/cv-presentation.js';
  window.mountLayout=()=>{
   const host=document.createElement('section');host.innerHTML='<form><button data-cv-save data-save-state="saved"></button></form>';document.body.replaceChildren(host);
   let preferences=normalizeCvPresentation({});const output=async()=>preferences;
   output.preferences=()=>preferences;output.channel=()=> 'pdf';output.selectChannel=()=>{};output.update=value=>{preferences=normalizeCvPresentation(value);};
   window.pdfJobs=[];window.abortCount=0;
   window.openLayout=bindCvLayoutEditor({host,output,pdfDocument:()=>({}),render:()=>'',renderPublic:()=>{},icon:()=>'<svg></svg>',e:String,onSave:async()=>true});
   window.openLayout();
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'text'},logLevel:'silent',plugins:[{name:'controlled-layout-render',setup(build){
  build.onResolve({filter:/\/shared\/agreement-pdf-view\.js$/},args=>({path:args.path,namespace:'controlled-pdf'}));
  build.onLoad({filter:/.*/,namespace:'controlled-pdf'},()=>({contents:`export const printAgreementPdf=()=>{};export function renderAgreementPdf(container,url,{signal}){return new Promise(resolve=>{window.pdfJobs.push({signal,resolve});signal.addEventListener('abort',()=>window.abortCount++,{once:true});});}`}));
  build.onResolve({filter:/\/cv-pdf-output\.js$/},args=>({path:args.path,namespace:'controlled-output'}));
  build.onLoad({filter:/.*/,namespace:'controlled-output'},()=>({contents:`export async function profilePdfBlob(){return new Blob(['PDF']);}`}));
  build.onResolve({filter:/\/cv-fonts\.js$/},args=>({path:args.path,namespace:'controlled-fonts'}));
  build.onLoad({filter:/.*/,namespace:'controlled-fonts'},()=>({contents:`export const cvFonts=new Proxy({},{get:()=>({family:'sans-serif'})});export async function loadCvFonts(){}`}));
 }}]});source=result.outputFiles[0].text;
});
test('Rapid layout edits abort previous PDF work; closing prevents stale ready state',async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addScriptTag({content:source});await page.evaluate(()=>window.mountLayout());
 await expect.poll(()=>page.evaluate(()=>window.pdfJobs.length)).toBe(1);
 const range=page.locator('dialog[aria-label="Edit profile layout"] input[name=bodyScale]');
 for(const value of [105,110,115]){
  await range.evaluate((input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},value);
  await expect.poll(()=>page.evaluate(()=>window.pdfJobs.length)).toBe(1+(value-100)/5);
 }
 expect(await page.evaluate(()=>window.pdfJobs.slice(0,-1).every(job=>job.signal.aborted))).toBe(true);
 await page.evaluate(()=>window.pdfJobs.slice(0,-1).forEach(job=>job.resolve()));await expect(page.locator('[data-layout-preview]')).toHaveAttribute('data-render-state','loading');
 await page.getByRole('button',{name:'Close layout editor',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.pdfJobs.at(-1).signal.aborted)).toBe(true);
 await page.evaluate(()=>window.pdfJobs.at(-1).resolve());await expect(page.locator('[data-layout-preview]')).not.toHaveAttribute('data-render-state','ready');
 await page.evaluate(()=>window.openLayout());await expect.poll(()=>page.evaluate(()=>window.pdfJobs.length)).toBe(5);await page.evaluate(()=>window.pdfJobs.at(-1).resolve());await expect(page.locator('[data-layout-preview]')).toHaveAttribute('data-render-state','ready');
});
