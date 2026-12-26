import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import config from '../../assets/data/control-center/cv.json' with {type:'json'};
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {bindCvLinksPresentation,renderCvLayoutControls} from './assets/js/layers/control-center/operations/cv-layout.js';
  import {normalizeCvPresentation} from './assets/js/layers/control-center/operations/cv-presentation.js';
  import {monochromeIcon} from './assets/js/layers/control-center/operations/assets.js';
  window.mountLinkPresentation=()=>{
   document.body.innerHTML='<div class="control-center-app"><main class="control-center-operations"><section id="links-tab"><div data-cv-link-rows>Existing link rows</div></section><section id="full-layout" class="control-center-cv-output"></section></main></div>';
   let current='public';const state={public:normalizeCvPresentation({},{channel:'public'}),pdf:normalizeCvPresentation({},{channel:'pdf'})};window.linkUpdates=[];
   const output={preferences:(target=current)=>state[target],channel:()=>current,selectChannel:target=>{current=target;},update:(value,target=current)=>{state[target]=normalizeCvPresentation(value,{channel:target});window.linkUpdates.push({target,value:structuredClone(state[target])});}};
   const profile=()=>({experience:[{title:'Visible position'}],education:[{title:'Hidden education',visible:false}]}),e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),icon=monochromeIcon;
   const fillLayout=renderCvLayoutControls(document.getElementById('full-layout'),{read:output.preferences,update:output.update,channel:output.channel,profile,e,icon});
   const fillLinks=bindCvLinksPresentation({host:document.getElementById('links-tab'),output,profile,e,icon});
   window.refreshLinkControls=()=>{fillLayout();fillLinks();};window.linkState=()=>structuredClone(state);window.linkChannel=()=>current;
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'links-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}],logLevel:'silent'});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');for(const style of ['00-orchestrator/00-control-center-all.css','shared/themes.css','operations.css','shared/toggle.css','shared/close-button.css'])await page.addStyleTag({url:'/assets/css/layers/control-center/'+style});await page.addScriptTag({content:source});await page.evaluate(()=>window.mountLinkPresentation());
});
const links=page=>page.locator('[data-cv-links-presentation]');

test('Links tab renders only canonical links/interaction groups and preserves existing link rows',async({page})=>{
 await expect(page.locator('#links-tab [data-cv-link-rows]')).toHaveText('Existing link rows');
 expect(await links(page).locator('[data-layout-group]').evaluateAll(nodes=>nodes.map(node=>node.dataset.layoutGroup))).toEqual(config.layoutGroups.filter(group=>['links','interaction'].includes(group.id)).map(group=>group.id));
 await expect(links(page).locator('[data-cv-branding],[data-section-order],[data-cv-colors],[data-layout-section]')).toHaveCount(0);
 await expect(links(page).getByRole('combobox',{name:'Links location',exact:true})).toBeVisible();await expect(links(page).getByRole('combobox',{name:'Tooltip content',exact:true})).toBeVisible();
 await links(page).getByRole('combobox',{name:'Link interaction',exact:true}).selectOption('opacity');await expect(links(page).getByRole('combobox',{name:'Tooltip content',exact:true})).toBeHidden();expect(await page.evaluate(()=>window.linkUpdates.length)).toBe(1);
 await page.evaluate(()=>window.refreshLinkControls());await expect(page.locator('#full-layout [name=linkInteraction]')).toHaveValue('opacity');
});

test('Links tab settings update each channel through output.update without public/PDF drift',async({page})=>{
 await links(page).getByRole('combobox',{name:'Links display',exact:true}).selectOption('external-label');
 await links(page).getByRole('combobox',{name:'Links direction',exact:true}).selectOption('horizontal');
 await links(page).getByRole('tab',{name:config.layoutTabs.find(tab=>tab.id==='pdf').label,exact:true}).click();
 await expect(links(page).getByRole('combobox',{name:'Links location',exact:true})).toHaveCount(0);await expect(links(page).getByRole('combobox',{name:'Link interaction',exact:true})).toBeHidden();
 await links(page).getByRole('combobox',{name:'Links placement',exact:true}).selectOption('footer');await links(page).getByRole('combobox',{name:'Links display',exact:true}).selectOption('label');
 await links(page).getByRole('tab',{name:config.layoutTabs.find(tab=>tab.id==='public').label,exact:true}).click();await expect(links(page).getByRole('combobox',{name:'Links display',exact:true})).toHaveValue('external-label');
 const state=await page.evaluate(()=>window.linkState());expect(state.public.linksDirection).toBe('horizontal');expect(state.public.publicLinksPlacement).toBe('tab');expect(state.pdf.linksPlacement).toBe('footer');expect(state.pdf.linksStyle).toBe('label');expect(await page.evaluate(()=>window.linkUpdates.map(item=>item.target))).toEqual(['public','public','pdf','pdf']);
});

test('Footer placement and scopes share one renderer in Links, Layout and spaced Section order',async({page},testInfo)=>{
 await links(page).getByRole('combobox',{name:'Links location',exact:true}).selectOption('footer');
 const scopes=links(page).locator('[data-public-links-sections]');await expect(scopes.getByRole('switch')).toHaveCount(2);await scopes.getByRole('switch',{name:'Profile',exact:true}).click();await page.evaluate(()=>window.refreshLinkControls());
 await expect(page.locator('#full-layout [data-layout-group=links] [data-public-links-sections]').getByRole('switch',{name:'Profile',exact:true})).toHaveAttribute('aria-checked','false');
 await page.getByRole('button',{name:'Section order',exact:true}).click();const order=page.getByRole('dialog',{name:'Section order',exact:true});await expect(order.locator('[data-public-links-sections]').getByRole('switch',{name:'Profile',exact:true})).toHaveAttribute('aria-checked','false');
 await expect(order.locator('[data-section-order-rows] [data-cv-links-placement]')).toHaveCount(0);await expect(order.getByRole('button',{name:'Reorder Links',exact:true})).toHaveCount(0);
 const spacing=await order.evaluate(dialog=>{const placement=dialog.querySelector('[data-cv-links-placement]'),rows=dialog.querySelector('[data-section-order-rows]'),label=placement.querySelector('label'),select=placement.querySelector('select'),caption=label.querySelector('span');return {parentDisplay:getComputedStyle(placement.parentElement).display,gap:parseFloat(getComputedStyle(placement.parentElement).gap),separation:placement.getBoundingClientRect().top-rows.getBoundingClientRect().bottom,captionBottom:caption.getBoundingClientRect().bottom,selectTop:select.getBoundingClientRect().top,overflow:dialog.scrollWidth-dialog.clientWidth};});
 expect(spacing.parentDisplay).toBe('grid');expect(spacing.gap).toBeGreaterThan(0);expect(spacing.separation).toBeGreaterThan(0);expect(spacing.selectTop).toBeGreaterThanOrEqual(spacing.captionBottom);expect(spacing.overflow).toBeLessThanOrEqual(1);
 await order.getByRole('combobox',{name:'Links location',exact:true}).selectOption('tab');await expect(order.locator('[data-public-links-sections]')).toHaveCount(0);await expect(order.getByRole('button',{name:'Reorder Links',exact:true})).toBeVisible();
 await order.getByRole('combobox',{name:'Links location',exact:true}).selectOption('footer');await expect(order.locator('[data-public-links-sections]').getByRole('switch',{name:'Profile',exact:true})).toHaveAttribute('aria-checked','false');await page.screenshot({path:testInfo.outputPath('section-order-links-spacing.png')});
 await order.getByRole('button',{name:'Close section order',exact:true}).click();await page.evaluate(()=>window.refreshLinkControls());await expect(links(page).getByRole('combobox',{name:'Links location',exact:true})).toHaveValue('footer');await page.screenshot({path:testInfo.outputPath('links-tab-controls.png')});
});
