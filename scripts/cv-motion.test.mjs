import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {cvMotionSections,normalizeCvMotion,cvMotionRule} from '../assets/js/layers/control-center/operations/cv-motion-model.js';
import config from '../assets/data/control-center/cv-motion.json' with {type:'json'};
import {normalizeCvPresentation} from '../assets/js/layers/control-center/operations/cv-presentation.js';

test('Motion uses the shared layout dialog and governed toolbar icon, never a profile tab',async()=>{
 const root=new URL('../assets/js/layers/control-center/operations/',import.meta.url),cv=await readFile(new URL('cv.js',root),'utf8'),layout=await readFile(new URL('cv-layout.js',root),'utf8');
 assert.doesNotMatch(cv+layout,/bindCvMotionTab|data-cv-part="motion"|control-center-motion-editor/);
 assert.match(cv,/mode:'motion'/);assert.match(cv,/editLayout\.before\(editMotion\)/);assert.match(cv,/editMotion\.className='ui-icon-button ui-hover-tooltip'/);assert.match(cv,/icon\(motionConfig\.icon\)/);
 assert.equal((layout.match(/panel\.innerHTML=/g)||[]).length,1);assert.match(layout,/mode='layout'/);assert.match(layout,/motionOnly\?'public':output\.channel\(\)/);assert.match(layout,/Close motion editor/);assert.match(layout,/Edit profile motion/);
});

test('motion keeps sections static by default and gives the portrait viewer an independent reveal',()=>{
 for(const value of [undefined,null,[],1,'reveal',{version:2,targets:{name:{effect:'reveal'}}}]){const result=normalizeCvMotion(value);assert.equal(result.version,1);assert.deepEqual(result.sections,{});for(const [target,rule] of Object.entries(result.targets))assert.equal(rule.effect,target==='portraitPreview'?'reveal':'none');}
 assert.equal(normalizeCvMotion().targets.portraitPreview.exit,true);assert.equal(normalizeCvMotion(undefined,{channel:'pdf'}).targets.portraitPreview.effect,'none');
 const first=normalizeCvMotion(),second=normalizeCvMotion();first.targets.name.fade=true;assert.equal(second.targets.name.fade,false);
});
test('motion normalizes only fixed keys and clamps finite numbers without coercion',()=>{
 const value={version:1,targets:{name:{effect:'reveal',duration:999999,direction:'left',fade:true,scale:-40,exit:true,url:'javascript:x'},more:{effect:'reveal',duration:Infinity,direction:'bad',fade:'true',scale:'105',exit:true},unknown:{effect:'reveal'}},sections:{experience:{entries:{effect:'reveal',duration:80.6,scale:999},name:{effect:'reveal'}},untrusted:{meters:{effect:'reveal'}}},unknown:'drop'};
 const result=normalizeCvMotion(value);assert.deepEqual(result.targets.name,{effect:'reveal',duration:1200,direction:'left',fade:true,scale:90});assert.deepEqual(result.targets.more,{effect:'reveal',duration:null,direction:'none',fade:false,scale:100,...config.exitDefaults,exit:true});assert.deepEqual(Object.keys(result.sections),['experience']);assert.deepEqual(Object.keys(result.sections.experience),['entries']);assert.equal(result.sections.experience.entries.duration,81);assert.equal(result.sections.experience.entries.scale,110);assert.equal(result.targets.unknown,undefined);assert.equal(result.unknown,undefined);assert.equal(value.targets.name.scale,-40);assert.deepEqual(normalizeCvMotion(result),result);
});
test('PDF channels are inert and section overrides are bounded to governed sections',()=>{
 const value={targets:{entries:{effect:'reveal',duration:80}},sections:{skills:{meters:{effect:'reveal',fade:true}}}};
 const pdf=normalizeCvMotion(value,{channel:'pdf'});assert.equal(pdf.targets.entries.effect,'none');assert.deepEqual(pdf.sections,{});assert.equal(cvMotionRule(value,'entries','experience').effect,'reveal');assert.equal(cvMotionRule(value,'meters','skills').fade,true);assert.ok(cvMotionSections.some(section=>section.id==='skills'));
});
test('presentation persists canonical motion only in the public channel',()=>{
 const input={motion:{targets:{name:{effect:'reveal',duration:90},more:{exit:true,exitEffect:'reveal',exitDuration:700,exitDirection:'right',exitFade:true,exitScale:105}}}};
 const value=normalizeCvPresentation(input,{channel:'public'});assert.equal(value.motion.targets.name.duration,90);assert.equal(value.motion.targets.more.duration,null);assert.equal(value.motion.targets.more.exitDuration,700);assert.equal(value.motion.targets.more.exitDirection,'right');assert.deepEqual(normalizeCvPresentation(value,{channel:'public'}),value);assert.equal(Object.hasOwn(normalizeCvPresentation(value),'motion'),false);
});
test('whole panels and links normalize independently globally and per section',()=>{
 const value={targets:{panel:{effect:'reveal',duration:180,fade:true},links:{effect:'reveal',duration:320,direction:'left'}},sections:{skills:{panel:{effect:'none'},links:{effect:'reveal',duration:90,direction:'right'}},links:{panel:{effect:'reveal',duration:450},links:{effect:'none'}}}};
 const normalized=normalizeCvMotion(value);
 assert.equal(normalized.targets.panel.duration,180);assert.equal(normalized.targets.links.duration,320);
 assert.equal(cvMotionRule(value,'panel','skills').effect,'none');assert.equal(cvMotionRule(value,'links','skills').duration,90);assert.equal(cvMotionRule(value,'links','experience').duration,320);assert.equal(cvMotionRule(value,'panel','links').duration,450);
 assert.deepEqual(normalizeCvMotion(normalized),normalized);assert.equal(normalizeCvMotion(value,{channel:'pdf'}).targets.panel.effect,'none');assert.equal(normalizeCvMotion(value,{channel:'pdf'}).targets.links.effect,'none');
 assert.equal(normalizeCvPresentation({motion:value}).motion,undefined);
});
