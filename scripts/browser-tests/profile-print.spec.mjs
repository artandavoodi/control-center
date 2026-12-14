import {test,expect} from '@playwright/test';
import {PDFDocument} from 'pdf-lib';

test('Public profile document route is anonymous while the workspace root remains protected',async({page})=>{
 await page.route('https://hahtbepdrjkjluhespbs.supabase.co/**',route=>route.fulfill({json:{first_name:'Public',last_name:'Profile'}}));const response=await page.goto('/profile/?name=public-profile&ref=9800000000000000');expect(response.status()).toBe(200);await expect(page.getByRole('heading',{name:'Public Profile',exact:true})).toBeVisible();await expect(page.getByRole('navigation',{name:'Operations',exact:true})).toHaveCount(0);await page.goto('/');await expect(page.getByRole('textbox',{name:'Email',exact:true})).toBeVisible();await expect(page.getByRole('navigation',{name:'Operations',exact:true})).toHaveCount(0);
});

test('Profile Print waits for every PDF page and produces populated pages without extras',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Native print-to-PDF inspection uses Chromium; shared print readiness is checked in the cross-browser suite.');
 await page.context().addInitScript(()=>{const add=FontFaceSet.prototype.add;FontFaceSet.prototype.add=function(font){if(this===document.fonts&&font.family.startsWith('g_d'))window.__pdfFontLoads=(window.__pdfFontLoads||0)+1;return add.call(this,font);};window.print=()=>{window.__profilePrintCalls=(window.__profilePrintCalls||0)+1;window.__profilePrintWasReady=document.body.dataset.printReady==='true';};});
 await page.route('https://hahtbepdrjkjluhespbs.supabase.co/**',route=>route.fulfill({json:{first_name:'Printable',last_name:'Profile',experience:Array.from({length:8},(_,index)=>({title:'Position '+index,organization:'Organization '+index,description:'Document content remains readable and complete when printed. '.repeat(12)}))}}));
 await page.goto('/profile/?name=printable-profile&ref=9800000000000000');await page.getByRole('button',{name:'More',exact:true}).click();const opening=page.waitForEvent('popup');await page.getByRole('button',{name:'Print',exact:true}).click();const printed=await opening;
 await expect(printed.locator('body')).toHaveAttribute('data-print-ready','true');await expect.poll(()=>printed.evaluate(()=>window.__profilePrintCalls||0)).toBe(1);expect(await printed.evaluate(()=>window.__profilePrintWasReady)).toBe(true);
 // PDF text must load in the popup's font set, not only in the originating page.
 expect(await printed.evaluate(()=>window.__pdfFontLoads||0)).toBeGreaterThan(0);
 const url=await printed.locator('body').getAttribute('data-pdf-source'),bytes=await page.evaluate(async url=>Array.from(new Uint8Array(await(await fetch(url)).arrayBuffer())),url),source=await PDFDocument.load(new Uint8Array(bytes)),paper=await PDFDocument.load(await printed.pdf({preferCSSPageSize:true,printBackground:true}));
 expect(source.getPageCount()).toBeGreaterThan(1);expect(await printed.locator('canvas').count()).toBe(source.getPageCount());expect(paper.getPageCount()).toBe(source.getPageCount());expect(paper.getPages().every(page=>page.node.Resources().keys().some(key=>key.toString()==='/XObject'))).toBe(true);await printed.close();
});
