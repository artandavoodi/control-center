import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';

let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {mountCvPublicProfile} from './assets/js/layers/control-center/operations/cv-public-profile.js';
  import {bindCvLayoutEditor,renderCvLayoutControls} from './assets/js/layers/control-center/operations/cv-layout.js';
  import {normalizeCvPresentation} from './assets/js/layers/control-center/operations/cv-presentation.js';
  import {normalizeCv} from './assets/js/layers/control-center/operations/cv-model.js';
  import {openStaffProfile} from './assets/js/layers/control-center/operations/staff-profile.js';
  import {bindCvMotion} from './assets/js/layers/control-center/operations/cv-motion-runtime.js';
  import {cvMotionPreset} from './assets/js/layers/control-center/operations/cv-motion-model.js';
  window.motionPreset=cvMotionPreset;
  window.bindMotionRuntime=bindCvMotion;
  const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  const icon=()=>'<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"/></svg>';
  const original=Element.prototype.animate;window.motionCalls=[];
  Element.prototype.animate=function(frames,timing){const animation=original.call(this,frames,timing);window.motionCalls.push({node:this,frames,timing,animation});return animation;};
  window.mountMotion=(motion={},editor=false,presentation={},content={})=>{
   window.motionCalls=[];document.body.dataset.cvPublic='true';document.body.innerHTML='<div class="control-center-app"><main class="control-center-cv-public"><div id="fixture"></div></main></div>';
   const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
   const cv=normalizeCv({first_name:'Motion',last_name:'Profile',headline:'Designer',summary:'Profile summary',skills:[{title:'Design',organization:'80%'}],experience:[{title:'Designer',organization:'Company',description:'Experience'}],links:[{platform:'website',label:'Portfolio',url:'https://example.test/portfolio'},{platform:'website',label:'Work',url:'https://example.test/work'}],...content,publicPresentation:{photoData:canvas.toDataURL('image/jpeg'),...presentation,motion}});
   const host=document.getElementById('fixture');
   const render=(host,p)=>mountCvPublicProfile({host,cv:{...cv,publicPresentation:p},e,icon,documents:false,previewActions:[{label:'Test action',run:()=>{window.actionDone=true;}}]});
   if(editor){
    host.innerHTML='<form><input name="draft" value="Unsaved profile draft"><button data-cv-save data-save-state="unsaved">Save</button></form><p data-cv-status></p>';
    let value=cv.publicPresentation,channel='pdf';const pdf={fontSize:17};const output=async({channel:target})=>target==='public'?value:pdf;output.preferences=target=>target==='public'?value:pdf;output.channel=()=>channel;output.selectChannel=next=>{channel=next;};output.update=(next,target)=>{if(target!=='public')throw Error('Motion changed PDF');value=normalizeCvPresentation(next,{channel:'public'});};window.readMotion=()=>value.motion;window.readOutput=()=>({channel,pdf,draft:host.querySelector('[name=draft]').value});window.saved=0;window.published=0;
    window.readPresentation=()=>structuredClone(value);
    const options={host,output,renderPublic:render,e,icon,onSave:async()=>{window.saved++;return true;},onPublish:async()=>{window.published++;return true;},isPublished:()=>Boolean(window.published)};
    window.openMotion=bindCvLayoutEditor({...options,mode:'motion'});window.openLayout=bindCvLayoutEditor(options);window.openMotion();
   }else{window.profile=render(host,cv.publicPresentation);window.remountMotion=()=>{window.profile=render(host,cv.publicPresentation);};}
  };
  window.calls=()=>window.motionCalls.map(({node,frames,timing})=>({tag:node.tagName,cls:node.getAttribute('class'),frames,timing,section:node.closest('[data-workspace-panel]')?.dataset.workspacePanel,panel:node.matches('[data-workspace-panel]'),link:node.matches('[data-public-links-footer] a, [data-workspace-panel] a')}));
  window.layoutMotion=(channel)=>{let value=normalizeCvPresentation({}, {channel});const host=document.createElement('div');document.body.replaceChildren(host);renderCvLayoutControls(host,{read:()=>value,update:next=>{value=normalizeCvPresentation(next,{channel});},channel:()=>channel,e,icon});};
  window.mountStaffMotion=()=>{
   document.body.innerHTML='<div class="control-center-app" id="staff-fixture"></div>';window.staffCurrent=true;window.staffMotionListeners=new Set();window.fontReleases=[];
   const add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window);window.addEventListener=(type,listener,...args)=>{if(type==='beforeprint')window.staffMotionListeners.add(listener);return add(type,listener,...args);};window.removeEventListener=(type,listener,...args)=>{if(type==='beforeprint')window.staffMotionListeners.delete(listener);return remove(type,listener,...args);};
   const load=FontFace.prototype.load;FontFace.prototype.load=function(){return load.call(this).then(font=>new Promise(resolve=>window.fontReleases.push(()=>resolve(font))));};
   window.staffReady=openStaffProfile({host:document.getElementById('staff-fixture'),client:{rpc:async()=>({data:{content:{first_name:'Staff',last_name:'Profile',publicPresentation:{motion:{targets:{name:{effect:'reveal',duration:1200,fade:true}}}}}}})},target:'staff',workspace:'test',e,icon,isCurrent:()=>window.staffCurrent});
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'text','.ttf':'binary'},logLevel:'silent',plugins:[{name:'motion-pdf-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}]});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');
 await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});
});
const reveal={effect:'reveal',duration:160,direction:'up',fade:true,scale:95};
const motionField=(page,target,field)=>page.locator('dialog[open] [data-layout-controls] [name="motion:'+target+':'+field+'"]');

test('Default motion offers four presets, confirms custom replacement and preserves manual section settings until chosen',async({page})=>{
 await page.evaluate(()=>window.mountMotion({sections:{skills:{entries:{effect:'reveal',duration:450}}}},true,{textColor:'#123456',backgroundColor:'#eeeeee',nameScale:120}));
 const otherPresentation=await page.evaluate(()=>{const {motion,...rest}=window.readPresentation();return rest;});expect(await page.evaluate(()=>window.readMotion().targets.portraitPreview.effect)).toBe('reveal');
 const dialog=page.getByRole('dialog',{name:'Edit profile motion',exact:true}),preset=dialog.getByRole('combobox',{name:'Default motion',exact:true});
 await expect(preset).toHaveValue('custom');await expect(preset.locator('option:not(:disabled)')).toHaveText(['None','Gentle','Balanced','Crisp']);await expect(preset.locator('option[value=custom]')).toHaveAttribute('disabled','');
 expect(await dialog.locator('[data-cv-motion-controls]').evaluate(root=>root.firstElementChild.contains(root.querySelector('[data-motion-preset]')))).toBe(true);
 const before=await page.evaluate(()=>window.readMotion());page.once('dialog',confirmation=>confirmation.dismiss());await preset.selectOption('gentle');await expect(preset).toHaveValue('custom');expect(await page.evaluate(()=>window.readMotion())).toEqual(before);
 page.once('dialog',confirmation=>{expect(confirmation.message()).toContain('all section overrides');void confirmation.accept();});await preset.selectOption('gentle');await expect(preset).toHaveValue('gentle');expect(await page.evaluate(()=>window.readMotion())).toEqual(await page.evaluate(()=>window.motionPreset('gentle')));
 await preset.selectOption('balanced');await expect(motionField(page,'name','duration')).toHaveValue('320');
 await motionField(page,'name','duration').fill('400');await motionField(page,'name','duration').press('Tab');await expect(preset).toHaveValue('custom');
 await dialog.getByRole('combobox',{name:'Motion section',exact:true}).selectOption('skills');await dialog.locator('[data-motion-inherit=entries]').uncheck();await motionField(page,'entries','direction').selectOption('left');const manual=await page.evaluate(()=>window.readMotion());
 await dialog.getByRole('combobox',{name:'Motion section',exact:true}).selectOption('');expect(await page.evaluate(()=>window.readMotion())).toEqual(manual);
 page.once('dialog',confirmation=>confirmation.accept());await preset.selectOption('crisp');expect(await page.evaluate(()=>window.readMotion())).toEqual(await page.evaluate(()=>window.motionPreset('crisp')));
 await preset.selectOption('none');expect(await page.evaluate(()=>window.readMotion())).toEqual(await page.evaluate(()=>window.motionPreset('none')));await expect(motionField(page,'portraitPreview','effect')).toHaveValue('none');await expect(motionField(page,'portraitPreview','exit')).not.toBeChecked();
 expect(await page.evaluate(()=>window.readOutput())).toEqual({channel:'pdf',pdf:{fontSize:17},draft:'Unsaved profile draft'});
 expect(await page.evaluate(()=>{const {motion,...rest}=window.readPresentation();return rest;})).toEqual(otherPresentation);
});
test('Preset playback keeps None fully static, avoids whole-panel duplication and honors reduced motion and print',async({page})=>{
 await page.evaluate(()=>window.mountMotion(window.motionPreset('none')));await page.getByRole('tab',{name:'Skills',exact:true}).click();await page.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Close profile',exact:true}).click();await page.getByRole('button',{name:'Open profile photo',exact:true}).click();await page.getByRole('button',{name:'Close photo',exact:true}).click();expect(await page.evaluate(()=>window.calls())).toEqual([]);
 for(const id of ['gentle','balanced','crisp']){
  await page.evaluate(id=>window.mountMotion(window.motionPreset(id)),id);await expect.poll(()=>page.evaluate(()=>window.calls().length)).toBeGreaterThan(0);expect(await page.evaluate(()=>window.calls().some(call=>call.panel))).toBe(false);
  const shape=await page.evaluate(()=>{const call=window.motionCalls.find(({node})=>node.matches('.control-center-cv-public-name > h1'));return {start:call.frames[0],duration:call.timing.duration};});
  if(id==='gentle'){expect(shape.duration).toBe(600);expect(shape.start).toEqual({opacity:0});}
  else if(id==='balanced'){expect(shape.duration).toBe(320);expect(Object.keys(shape.start).sort()).toEqual(['opacity','translate']);expect(shape.start.translate).not.toBe('0px 0px');}
  else{expect(shape.duration).toBe(160);expect(shape.start).toEqual({opacity:0,scale:'0.98'});}
  await page.emulateMedia({reducedMotion:'reduce'});await expect.poll(()=>page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);await page.evaluate(()=>new Promise(requestAnimationFrame));await page.evaluate(()=>{window.motionCalls=[];window.profile.motion.replay();});expect(await page.evaluate(()=>window.calls())).toEqual([]);
  await page.emulateMedia({reducedMotion:'no-preference',media:'print'});await expect.poll(()=>page.evaluate(()=>matchMedia('print').matches)).toBe(true);await page.evaluate(()=>{window.motionCalls=[];window.profile.motion.replay();});expect(await page.evaluate(()=>window.calls())).toEqual([]);await page.emulateMedia({media:'screen'});await expect.poll(()=>page.evaluate(()=>!matchMedia('print').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
 }
});

test('Whole-tab motion replays on switches and suppresses child animations; per-tab NONE restores them',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{panel:{...reveal,duration:1200},entries:reveal,links:reveal,meters:reveal},sections:{experience:{panel:{...reveal,duration:450}}}}),reveal);
 await expect.poll(()=>page.evaluate(()=>window.calls().length)).toBe(1);
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='skills').length)).toBe(1);
 expect(await page.evaluate(()=>window.calls().every(call=>call.panel))).toBe(true);
 await page.evaluate(()=>{window.previousPanel=window.motionCalls.find(call=>call.node.dataset.workspacePanel==='skills').animation;window.previousPanel.pause();});
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.previousPanel.playState)).toBe('idle');
 await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='experience').map(call=>call.timing.duration))).toEqual([450]);
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='skills').length)).toBe(2);
 await page.evaluate(()=>window.profile.motion.replay('skills'));expect(await page.evaluate(()=>window.calls().filter(call=>call.section==='skills').length)).toBe(3);
 await page.evaluate(reveal=>{window.motionCalls=[];window.profile.motion.update({targets:{panel:reveal,entries:reveal,meters:reveal},sections:{skills:{panel:{effect:'none'}}}});},reveal);
 const calls=await page.evaluate(()=>window.calls());expect(calls).toHaveLength(3);expect(calls.every(call=>call.section==='skills'&&!call.panel)).toBe(true);await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow','80');
});
test('Links tab has independent per-tab link motion, not duplicated entry motion',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{entries:reveal,links:{...reveal,duration:320}},sections:{links:{links:{...reveal,duration:240,direction:'right'}}}}),reveal);
 await page.getByRole('tab',{name:'Links',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='links').length)).toBe(2);
 const links=await page.evaluate(()=>window.calls().filter(call=>call.section==='links'));expect(links.every(call=>call.link&&call.timing.duration===240)).toBe(true);
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await page.getByRole('tab',{name:'Links',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='links').length)).toBe(4);
 await page.evaluate(()=>window.profile.motion.replay('links'));expect(await page.evaluate(()=>window.calls().filter(call=>call.section==='links').length)).toBe(6);
});
test('Certification external link uses its tab override, replays, and stays visible with reduced motion',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{links:reveal},sections:{certifications:{links:{...reveal,duration:340,direction:'right'}}}},false,{},
  {certifications:[{title:'Certified designer',organization:'Institute',url:'https://example.test/certificate'}]}),reveal);
 await page.getByRole('tab',{name:'Certifications',exact:true}).click();const link=page.locator('[data-workspace-panel=certifications] a[href="https://example.test/certificate"]');
 await expect(link).toBeVisible();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.link&&call.section==='certifications').length)).toBe(1);
 const calls=await page.evaluate(()=>window.calls().filter(call=>call.section==='certifications'));expect(calls).toHaveLength(1);expect(calls[0].timing.duration).toBe(340);expect(parseFloat(calls[0].frames[0].translate)).toBeLessThan(0);
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await page.getByRole('tab',{name:'Certifications',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.link&&call.section==='certifications').length)).toBe(2);
 await page.emulateMedia({reducedMotion:'reduce'});await expect.poll(()=>page.evaluate(()=>document.getAnimations().length)).toBe(0);
 await page.evaluate(()=>window.profile.motion.replay('certifications'));expect(await page.evaluate(()=>window.calls().filter(call=>call.link&&call.section==='certifications').length)).toBe(2);
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await page.getByRole('tab',{name:'Certifications',exact:true}).click();await expect(link).toBeVisible();expect(await link.evaluate(node=>getComputedStyle(node).opacity)).toBe('1');expect(await page.evaluate(()=>window.calls().filter(call=>call.link&&call.section==='certifications').length)).toBe(2);
});
test('Persistent footer links replay with active-tab overrides independently of whole-panel motion',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{panel:reveal,links:{...reveal,duration:1200}},sections:{skills:{links:{...reveal,duration:90}},experience:{links:{...reveal,duration:450}}}},false,{publicLinksPlacement:'footer',publicLinksSections:['personal','skills','experience']}),reveal);
 await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.link).length)).toBe(2);
 await page.evaluate(()=>{window.oldLinks=window.motionCalls.filter(call=>call.node.closest('[data-public-links-footer]')).map(call=>call.animation);window.oldLinks.forEach(animation=>animation.pause());});
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.link).length)).toBe(4);expect(await page.evaluate(()=>window.oldLinks.every(animation=>animation.playState==='idle'))).toBe(true);
 expect(await page.evaluate(()=>window.calls().filter(call=>call.link).slice(-2).map(call=>call.timing.duration))).toEqual([90,90]);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.link).length)).toBe(6);expect(await page.evaluate(()=>window.calls().filter(call=>call.link).slice(-2).map(call=>call.timing.duration))).toEqual([450,450]);
 await page.evaluate(()=>window.profile.motion.replay('experience'));expect(await page.evaluate(()=>window.calls().filter(call=>call.link).length)).toBe(8);
});
test('New targets are inert for reduced motion and PDF, and detach/destroy abort running playback',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(reveal=>window.mountMotion({targets:{panel:reveal,links:reveal}}),reveal);await page.getByRole('tab',{name:'Links',exact:true}).click();expect(await page.evaluate(()=>window.calls())).toEqual([]);
 await page.emulateMedia({reducedMotion:'no-preference'});await expect.poll(()=>page.evaluate(()=>window.calls().length)).toBe(1);
 await page.evaluate(()=>{window.running=window.motionCalls.at(-1).animation;window.running.pause();document.querySelector('[data-workspace-panel=links]').remove();});await expect.poll(()=>page.evaluate(()=>window.running.playState)).toBe('idle');
 await page.evaluate(reveal=>{const root=window.profile.root;window.profile.motion.destroy();window.motionCalls=[];window.pdfMotion=window.bindMotionRuntime({root,value:{targets:{panel:reveal,links:reveal}},channel:'pdf'});window.pdfMotion.replay();window.pdfMotion.destroy();window.pdfMotion.replay('skills');},reveal);expect(await page.evaluate(()=>window.calls())).toEqual([]);
});

test('Default NONE never hides content or creates animations',async({page})=>{
 await page.evaluate(()=>window.mountMotion());await expect(page.getByRole('heading',{name:'Motion Profile'})).toBeVisible();await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow','80');expect(await page.evaluate(()=>window.calls())).toEqual([]);
});
test('Targets use independent timing and directions; measuring never loops the observer',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{portrait:reveal,name:{...reveal,duration:280,direction:'left'},title:{...reveal,duration:350,direction:'right'},navigation:{...reveal,duration:420,direction:'down'}}}),reveal);
 await expect.poll(()=>page.evaluate(()=>window.calls().length)).toBe(4);
 const calls=await page.evaluate(()=>window.calls());expect(calls.map(call=>call.timing.duration)).toEqual([160,280,350,420]);expect(calls[0].frames[0].translate).not.toBe('0px 0px');
 await page.waitForTimeout(600);expect(await page.evaluate(()=>window.calls().length)).toBe(4);expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
});
test('Cached tabs replay content and per-section meters without changing their values',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{entries:reveal},sections:{skills:{meters:{...reveal,duration:310},entries:{...reveal,duration:230}}}}),reveal);
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='skills').length)).toBe(3);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.calls().filter(call=>call.section==='skills').length)).toBe(6);
 await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow','80');await page.waitForTimeout(400);expect(await page.getByRole('meter').locator('path:last-child').evaluate(node=>getComputedStyle(node).strokeDashoffset)).toBe('0px');
});
test('Meter stroke visibly reveals with a real dash pattern; rapid tab changes cancel hidden work',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{entries:reveal,meters:{...reveal,duration:1200}}}),reveal);await page.getByRole('tab',{name:'Skills',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.motionCalls.filter(call=>call.node.tagName.toLowerCase()==='path').length)).toBe(1);
 const progress=await page.evaluate(()=>{const call=window.motionCalls.find(call=>call.node.tagName.toLowerCase()==='path');call.animation.pause();call.animation.currentTime=600;const style=getComputedStyle(call.node);return {dash:style.strokeDasharray,offset:parseFloat(style.strokeDashoffset),length:call.node.getTotalLength(),frames:call.frames};});
 expect(progress.dash).not.toBe('none');expect(progress.offset).toBeGreaterThan(0);expect(progress.offset).toBeLessThan(progress.length);expect(progress.frames[1].strokeDashoffset).toBe(0);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(animation=>animation.effect.target.closest('[hidden]')).length)).toBe(0);await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect(page.getByRole('tab',{name:'Skills',exact:true})).toBeFocused();
 await page.emulateMedia({reducedMotion:'reduce'});await expect.poll(()=>page.evaluate(()=>document.getAnimations().length)).toBe(0);await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow','80');
});
test('More entry/exit are independent; repeated Escape and close remain usable',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{more:{...reveal,exit:true,exitEffect:'reveal',exitDuration:300,exitDirection:'right',exitFade:true,exitScale:105}}}),reveal);
 await page.getByRole('button',{name:'More',exact:true}).click();await expect(page.getByRole('dialog',{name:'Profile',exact:true})).toBeVisible();await page.getByRole('button',{name:'Close profile',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Profile',exact:true})).not.toBeVisible();
 const calls=await page.evaluate(()=>window.calls().filter(call=>call.tag==='DIALOG'));expect(calls.some(call=>call.timing.duration===160)).toBe(true);expect(calls.some(call=>call.timing.duration===300)).toBe(true);
 await page.getByRole('button',{name:'More',exact:true}).click();await page.keyboard.press('Escape');await page.keyboard.press('Escape');await expect(page.getByRole('dialog',{name:'Profile',exact:true})).not.toBeVisible();await expect(page.getByRole('button',{name:'More',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('menuitem',{name:'Test action',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.actionDone)).toBe(true);
});
test('A stalled More exit still closes and reduced motion cancels playback',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{name:reveal,more:{...reveal,exit:true,exitEffect:'reveal',exitDuration:160,exitFade:true}}}),reveal);
 await page.getByRole('button',{name:'More',exact:true}).click();await page.evaluate(()=>{window.profile.options.close();for(const call of window.motionCalls.filter(call=>call.node.tagName==='DIALOG'&&call.animation.playState==='running'))call.animation.pause();});await expect(page.getByRole('dialog',{name:'Profile',exact:true})).not.toBeVisible();
 await page.emulateMedia({reducedMotion:'reduce'});await expect.poll(()=>page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);await page.evaluate(()=>new Promise(requestAnimationFrame));await expect.poll(()=>page.evaluate(()=>document.getAnimations().length)).toBe(0);await page.evaluate(()=>{window.motionCalls=[];window.profile.motion.replay();});expect(await page.evaluate(()=>window.calls())).toEqual([]);await expect(page.getByRole('heading',{name:'Motion Profile'})).toBeVisible();
});
test('Remount keeps one More dialog and print channels never animate',async({page})=>{
 await page.evaluate(reveal=>window.mountMotion({targets:{name:reveal,more:reveal}}),reveal);await page.evaluate(()=>window.remountMotion());await expect(page.getByRole('button',{name:'More',exact:true})).toHaveCount(1);await expect(page.locator('dialog')).toHaveCount(1);
 await page.emulateMedia({media:'print'});await page.evaluate(()=>{window.motionCalls=[];window.profile.motion.replay();});expect(await page.evaluate(()=>window.calls())).toEqual([]);
 await page.emulateMedia({media:'screen'});await page.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Close profile',exact:true}).click();await expect(page.locator('dialog')).not.toBeVisible();
});
test('Motion dialog edits stay focused, inherit section overrides, and use the exact public preview',async({page})=>{
 await page.evaluate(()=>window.mountMotion({},true));await expect(page.locator('dialog[open] [data-layout-preview]')).toHaveAttribute('data-render-state','ready');
 await motionField(page,'name','effect').selectOption('reveal');await motionField(page,'name','duration').fill('240');await motionField(page,'name','duration').press('Tab');expect(await page.evaluate(()=>window.readMotion().targets.name.duration)).toBe(240);
 const scale=motionField(page,'name','scale');await scale.focus();await scale.evaluate(input=>{input.value='96';input.dispatchEvent(new Event('input',{bubbles:true}));});await expect(scale).toBeFocused();expect(await page.evaluate(()=>window.readMotion().targets.name.scale)).toBe(96);
 await page.getByRole('combobox',{name:'Motion section',exact:true}).selectOption('skills');const inherit=page.locator('[data-motion-inherit=meters]');await inherit.uncheck();await motionField(page,'meters','effect').selectOption('reveal');expect(await page.evaluate(()=>window.readMotion().sections.skills.meters.effect)).toBe('reveal');await inherit.check();expect(await page.evaluate(()=>window.readMotion().sections.skills)).toBeUndefined();
 const preview=page.locator('dialog[open]').frameLocator('iframe[title="Public profile preview"]');await expect(preview.getByRole('heading',{name:'Motion Profile'})).toBeVisible();await preview.getByRole('tab',{name:'Skills',exact:true}).click();await expect(preview.getByRole('meter')).toHaveAttribute('aria-valuenow','80');
});
test('Standalone Motion exposes independent whole-panel and link settings globally and per tab',async({page})=>{
 await page.evaluate(()=>window.mountMotion({},true));const dialog=page.getByRole('dialog',{name:'Edit profile motion',exact:true});
 await expect(dialog.locator('legend',{hasText:'Tab content (whole panel)'})).toHaveCount(1);await expect(dialog.locator('legend',{hasText:'Links'})).toHaveCount(1);
 await motionField(page,'panel','effect').selectOption('reveal');await motionField(page,'panel','duration').fill('280');await motionField(page,'panel','duration').press('Tab');
 await motionField(page,'links','effect').selectOption('reveal');await motionField(page,'links','direction').selectOption('left');
 expect(await page.evaluate(()=>window.readMotion().targets.panel.duration)).toBe(280);expect(await page.evaluate(()=>window.readMotion().targets.links.direction)).toBe('left');
 await page.getByRole('combobox',{name:'Motion section',exact:true}).selectOption('skills');
 await expect(motionField(page,'panel','effect')).toBeDisabled();await expect(motionField(page,'links','effect')).toBeDisabled();
 await dialog.locator('[data-motion-inherit=panel]').uncheck();await motionField(page,'panel','effect').selectOption('none');
 await dialog.locator('[data-motion-inherit=links]').uncheck();await motionField(page,'links','direction').selectOption('right');
 expect(await page.evaluate(()=>window.readMotion().sections.skills.panel.effect)).toBe('none');expect(await page.evaluate(()=>window.readMotion().sections.skills.links.direction)).toBe('right');expect(await page.evaluate(()=>window.readMotion().targets.links.direction)).toBe('left');
 await dialog.locator('[data-motion-inherit=panel]').check();await dialog.locator('[data-motion-inherit=links]').check();expect(await page.evaluate(()=>window.readMotion().sections.skills)).toBeUndefined();
});
test('Motion preview stays inside its pane while controls scroll independently',async({page})=>{
 await page.evaluate(()=>window.mountMotion({},true));await expect(page.locator('dialog[open] [data-layout-preview]')).toHaveAttribute('data-render-state','ready');
 const canvas=page.locator('dialog[open] [data-layout-preview]'),frame=canvas.locator('iframe'),controls=page.locator('dialog[open] [data-layout-controls]');
 const bounds=()=>canvas.evaluate(node=>{const box=node.getBoundingClientRect(),frame=node.querySelector('iframe').getBoundingClientRect();return {width:box.width,height:box.height,delta:Math.max(Math.abs(frame.left-box.left),Math.abs(frame.top-box.top)),overflow:frame.right-box.right};});
 const initial=await bounds();expect(initial.width).toBeGreaterThan(0);expect(initial.height).toBeGreaterThan(0);expect(initial.delta).toBeLessThan(1);expect(initial.overflow).toBeLessThanOrEqual(1);
 const before=await frame.boundingBox();await controls.evaluate(node=>{node.scrollTop=node.scrollHeight;});await expect.poll(()=>controls.evaluate(node=>node.scrollTop)).toBeGreaterThan(0);const after=await frame.boundingBox();expect(Math.abs(after.y-before.y)).toBeLessThan(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('Layout never duplicates the standalone Motion controls',async({page})=>{
 await page.evaluate(()=>window.layoutMotion('public'));await expect(page.locator('[data-cv-motion-controls]')).toHaveCount(0);
 await page.evaluate(()=>window.layoutMotion('pdf'));await expect(page.locator('[data-cv-motion-controls]')).toHaveCount(0);
});
test('Motion shares the layout frame and actions while preserving draft and PDF channel',async({page})=>{
 await page.evaluate(()=>window.mountMotion({},true));const motion=page.getByRole('dialog',{name:'Edit profile motion',exact:true});await expect(motion.locator('[data-layout-preview]')).toHaveAttribute('data-render-state','ready');
 await expect(motion.getByRole('tab',{name:'PDF',exact:true})).toHaveCount(0);
 const geometry=dialog=>dialog.evaluate(node=>{const box=node.getBoundingClientRect(),grid=node.querySelector('.control-center-cv-layout-editor'),controls=node.querySelector('[data-layout-controls]'),preview=node.querySelector('[data-layout-preview]');return {x:box.x,y:box.y,width:box.width,height:box.height,grid:getComputedStyle(grid).gridTemplateColumns,controls:controls.getBoundingClientRect().x,preview:preview.getBoundingClientRect().x,header:node.querySelector('header').outerHTML.replace(/Edit profile motion|Close motion editor|Close layout editor/g,'TITLE').replace(/<div data-layout-channels>[\s\S]*?<\/div><div class="control-center-contract-actions">/,'<div class="control-center-contract-actions">')};});
 const before=await geometry(motion);await motion.getByRole('button',{name:'Save',exact:true}).click();await expect(motion).toBeVisible();expect(await page.evaluate(()=>window.saved)).toBe(1);
 await motion.getByRole('button',{name:'Publish',exact:true}).click();await expect(motion.getByRole('button',{name:'Save and update public profile',exact:true})).toBeVisible();await motion.getByRole('button',{name:'Save and update public profile',exact:true}).click();expect(await page.evaluate(()=>window.published)).toBe(2);
 await motion.getByRole('button',{name:'Close motion editor',exact:true}).click();await expect(motion).not.toBeVisible();expect(await page.evaluate(()=>window.readOutput())).toEqual({channel:'pdf',pdf:{fontSize:17},draft:'Unsaved profile draft'});
 await page.evaluate(()=>window.openLayout());const layout=page.getByRole('dialog',{name:'Edit profile layout',exact:true});const after=await geometry(layout);for(const key of ['x','y','width','height','grid','controls','preview'])expect(after[key]).toBe(before[key]);
 await layout.getByRole('button',{name:'Close layout editor',exact:true}).click();await page.evaluate(()=>window.openMotion());await expect(motion).toBeVisible();await page.keyboard.press('Escape');await expect(motion).not.toBeVisible();
});
for(const state of ['close','stale'])test('Staff viewer '+state+' during font loading destroys Motion before binding exports',async({page})=>{
 await page.evaluate(()=>window.mountStaffMotion());await expect(page.locator('.control-center-cv-public-profile')).toBeVisible();await expect.poll(()=>page.evaluate(()=>window.staffMotionListeners.size)).toBe(1);await expect.poll(()=>page.evaluate(()=>window.fontReleases.length)).toBeGreaterThan(0);
 await page.evaluate(state=>{window.staffToggle=document.querySelector('[data-cv-pdf]');if(state==='close')document.querySelector('.control-center-profile-viewer').close();else window.staffCurrent=false;},state);
 if(state==='close')await expect(page.locator('.control-center-profile-viewer')).toHaveCount(0);
 await page.evaluate(async()=>{window.fontReleases.forEach(release=>release());await window.staffReady;});expect(await page.evaluate(()=>window.staffMotionListeners.size)).toBe(0);expect(await page.evaluate(()=>window.staffToggle.onchange)).toBeNull();
});
