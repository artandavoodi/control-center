import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {mountArtistEnquiries} from './assets/js/layers/control-center/operations/artist-enquiries.js';
  import {mountRegistry} from './assets/js/layers/control-center/operations/registry.js';
  const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),icon=path=>'<img class="control-center-operation-icon" alt="" src="/registry/icons/public/assets/'+path+'">';
  window.mountCopyFixture=async kind=>{
   document.body.innerHTML='<div class="control-center-app"><main class="control-center-operations"><section data-copy-fixture></section></main></div>';
   window.copyWrites=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(window.copyFailure)throw Error('Clipboard unavailable');window.copyWrites.push(text);}}});
   const content=document.querySelector('[data-copy-fixture]');
   if(kind==='registry')return mountRegistry({content,e,icon,isCurrent:()=>true});
   const row={id:'copy-artist',artist_name:'Copy artist',reply_email:'artist@example.test',created_at:'2026-12-26T10:00:00Z',status:'new',payload:{artist:'Synthetic artist',email:'artist@example.test'},profiles:[]};
   const client={from:()=>({select:()=>({order:()=>({limit:async()=>({data:[row]})})})})};
   return mountArtistEnquiries({content,client,staff:{permissions:[],is_owner:false},workspace:{workspace_key:'artanrecords'},e,icon,isCurrent:()=>true,onNavigate:()=>{}});
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'copy-test-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}],logLevel:'silent'});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.route('**/assets/data/control-center/registry-index.json*',route=>route.fulfill({json:{tokens:[{id:'spacing-md',value:'16px',source:'registry/tokens/manifests/runtime-tokens.json'}],icons:[],brands:[],components:[],motions:[]}}));
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');for(const style of ['00-orchestrator/00-control-center-all.css','shared/themes.css','operations.css','shared/close-button.css'])await page.addStyleTag({url:'/assets/css/layers/control-center/'+style});await page.addScriptTag({content:source});
});

test('Registry copy preserves result status and shows Copied instead of permanent success text',async({page})=>{
 await page.evaluate(()=>window.mountCopyFixture('registry'));const status=page.locator('[data-registry-content] > [role=status]'),before=await status.textContent();await page.getByRole('button',{name:'Copy ID',exact:true}).click();
 expect(await page.evaluate(()=>window.copyWrites)).toEqual(['token:--spacing-md']);await expect(page.locator('.system-save-confirmation')).toHaveText('Copied!');await expect(status).toHaveText(before);
});

test('Enquiry copy keeps its accessible action name and places feedback in the open record',async({page})=>{
 await page.evaluate(()=>window.mountCopyFixture('artist'));await page.getByRole('button',{name:'Copy artist',exact:true}).click();const record=page.getByRole('dialog',{name:'Copy artist',exact:true}),button=record.locator('[data-copy-value]').first(),label=await button.getAttribute('aria-label');await button.click();
 await expect(button).toHaveAttribute('aria-label',label);await expect(record.locator('.system-save-confirmation')).toHaveText('Copied!');expect(await page.evaluate(()=>window.copyWrites[0])).toBe('artist@example.test');
});

test('Reply copy preserves draft text, shows feedback in its dialog, and leaves failures inline',async({page})=>{
 await page.evaluate(()=>window.mountCopyFixture('artist'));await page.getByRole('button',{name:'Copy artist',exact:true}).click();await page.getByRole('button',{name:'Reply',exact:true}).click();const reply=page.getByRole('dialog',{name:'Reply to Copy artist',exact:true}),body=reply.locator('[name=body]');await body.fill('My unchanged draft body.');const status=reply.locator('[data-reply-status]'),before=await status.textContent();
 await reply.getByRole('button',{name:'Copy reply',exact:true}).click();await expect(reply.locator('.system-save-confirmation')).toHaveText('Copied!');await expect(body).toHaveValue('My unchanged draft body.');await expect(status).toHaveText(before);expect(await page.evaluate(()=>window.copyWrites[0])).toContain('To: artist@example.test\nSubject:');
 await page.evaluate(()=>window.copyFailure=true);await reply.getByRole('button',{name:'Copy reply',exact:true}).click();await expect(status).toHaveText('Copy unavailable. Select the message to copy it.');
});
