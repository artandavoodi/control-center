import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {mountPreviews} from './assets/js/layers/control-center/operations/previews.js';
  import {requestBrowserConsent} from './assets/js/layers/control-center/operations/mac-connection.js';
  import {monochromeIcon} from './assets/js/layers/control-center/operations/assets.js';
  window.mountLocalDevelopment=async()=>{
   document.body.innerHTML='<div class="control-center-app"><main class="control-center-operations"><section data-operation-content></section></main></div>';
   const client={auth:{getSession:async()=>({data:{session:{user:{id:'local-help-test'},access_token:'synthetic-test-token'}}})},from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:null})})};
   window.copyWrites=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(window.copyFailure)throw Error('Clipboard unavailable');window.copyWrites.push(text);}}});
   await mountPreviews({content:document.querySelector('[data-operation-content]'),client,staff:{enabled:true,is_owner:true},workspace:{workspace_key:'neuroartan'},context:{allBrands:true},e:value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),icon:monochromeIcon,isCurrent:()=>true});
  };
  window.openConnectionConsent=()=>{window.consentResult='pending';void requestBrowserConsent().then(value=>{window.consentResult=value;});};
 `},bundle:true,write:false,platform:'browser',format:'iife',logLevel:'silent'});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.route('**/api/previews/catalogue',route=>route.fulfill({json:{repositories:[{id:'jobs',brand:'neuroartan',domains:['jobs.neuroartan.com'],ready:false}]}}));
 await page.route('**/api/previews/jobs/start',route=>route.fulfill({json:{ready:true,url:'http://127.0.0.1:8927/',localUrl:'http://127.0.0.1:8927/',output:'Synthetic preview ready.'}}));
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');
 for(const path of ['00-orchestrator/00-control-center-all.css','shared/themes.css','operations.css','shared/close-button.css'])await page.addStyleTag({url:'/assets/css/layers/control-center/'+path});
 await page.addScriptTag({content:source});await page.evaluate(()=>window.mountLocalDevelopment());
});

test('Local preview and connection explanations live in shared Help dialogs, not inline notes',async({page},testInfo)=>{
 await expect(page.locator('[data-operation-content] > .control-center-field-note')).toHaveCount(0);
 const help=page.getByRole('button',{name:'Local preview help',exact:true});await expect(help).toHaveClass('ui-icon-button');await help.click();
 const dialog=page.getByRole('dialog',{name:'Local preview help',exact:true});await expect(dialog).toHaveClass('control-center-contract-options');await expect(dialog).toContainText('These actions do not publish');await expect(dialog).toContainText('registered private preview address');
 const shape=await dialog.evaluate(node=>{const probe=document.createElement('span');probe.style.borderRadius='var(--shape-dialog-radius)';node.append(probe);const value={actual:getComputedStyle(node).borderRadius,expected:getComputedStyle(probe).borderRadius};probe.remove();return value;});expect(shape.actual).toBe(shape.expected);
 await page.screenshot({path:testInfo.outputPath('local-preview-help.png')});await dialog.getByRole('button',{name:'Close local preview help',exact:true}).click();await expect(help).toBeFocused();
 await page.getByRole('button',{name:'Private Mac connection help',exact:true}).click();const connection=page.getByRole('dialog',{name:'Private Mac connection help',exact:true});await expect(connection).toContainText('not device verification');await expect(connection).toContainText('not the address saved to your account');
 await connection.press('Escape');await expect(connection).not.toBeVisible();
});

test('Copy local address uses the shared animated transient Copied confirmation and keeps errors inline',async({page})=>{
 await page.getByRole('button',{name:'Run',exact:true}).click();await expect(page.getByRole('button',{name:'Copy local address',exact:true})).toBeVisible();const status=page.locator('[data-preview-status]'),before=await status.textContent();await page.getByRole('button',{name:'Copy local address',exact:true}).click();
 expect(await page.evaluate(()=>window.copyWrites)).toEqual(['http://127.0.0.1:8927/']);const toast=page.locator('.system-save-confirmation');await expect(toast).toHaveText('Copied!');await expect(toast).toHaveAttribute('data-visible','true');await expect(status).toHaveText(before);
 await expect.poll(()=>toast.evaluate(node=>getComputedStyle(node).opacity)).toBe('1');await expect(toast).toHaveAttribute('data-visible','false',{timeout:6000});
 await page.evaluate(()=>window.copyFailure=true);await page.getByRole('button',{name:'Copy local address',exact:true}).click();await expect(status).toHaveText('Select the local address and copy it.');await expect(toast).toHaveAttribute('data-visible','false');
});

test('Connection consent keeps the short safety warning and exposes details through nested Help',async({page})=>{
 await page.evaluate(()=>window.openConnectionConsent());const consent=page.getByRole('dialog',{name:'Use your private Mac connection',exact:true});await expect(consent.locator('form > p')).toHaveText('Only continue in a browser you control.');
 await consent.getByRole('button',{name:'Private Mac connection help',exact:true}).click();const help=consent.getByRole('dialog',{name:'Private Mac connection help',exact:true});await expect(help).toContainText('otherwise it lasts for this browser session');await help.press('Escape');await expect(consent).toBeVisible();
 await consent.getByRole('checkbox',{name:'Remember this browser',exact:true}).check();await consent.getByRole('button',{name:'Continue',exact:true}).click();expect(await page.evaluate(()=>window.consentResult)).toEqual({remember:true});
});
