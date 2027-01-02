import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import config from '../assets/data/control-center/cv.json' with {type:'json'};
import {normalizeProfileUrl} from '../assets/js/layers/control-center/operations/shared/url-field.js';
import {cvLinks} from '../assets/js/layers/control-center/operations/cv-links.js';
const linkedin=config.socialLinks.find(item=>item.id==='linkedin_url');
test('LinkedIn handles retain /in/ with trailing slash, query and fragment',()=>{
 for(const [input,suffix] of [['example','example'],['example/','example/'],['example/?trk=review#about','example/?trk=review#about'],['in/example/','example/'],['/in/example/','example/']])assert.equal(normalizeProfileUrl(input,linkedin),'https://www.linkedin.com/in/'+suffix);
 for(const url of ['https://linkedin.com/in/example/','http://www.linkedin.com/in/example/','https://www.linkedin.com/company/example/?trk=review#about','https://www.linkedin.com/in/example/details/experience/'])assert.equal(normalizeProfileUrl(url,linkedin),url);
});
test('Medium stays a dynamic choice and existing custom/saved links are not rewritten',()=>{
 const medium=config.socialLinks.find(item=>item.id==='medium_url');assert.equal(medium.dynamicOnly,true);assert.equal(medium.icon,'system/social/medium.svg');assert.equal(normalizeProfileUrl('@example',medium),'https://medium.com/@example');
 const source={links:[{platform:'website',label:'My custom publication',url:'https://journal.example.test/posts/one#notes',visible:false},{platform:'medium_url',label:'Saved article',url:'https://medium.com/@example/story-123?source=profile#section'},{platform:'linkedin_url',label:'Organization',url:'https://www.linkedin.com/company/example/'}]},before=structuredClone(source);
 assert.deepEqual(cvLinks(source).map(row=>({platform:row.platform,label:row.label,url:row.url,visible:row.visible})),source.links.map(row=>({...row,visible:row.visible!==false})));assert.deepEqual(source,before);
});
test('Apple Music uses existing artwork and Medium is an unavailable pending slot',async()=>{
 assert.equal(config.socialLinks.find(item=>item.id==='apple_music_url').icon,'layers/website/social/platforms/apple-music.svg');
 const index=JSON.parse(await readFile(new URL('../assets/data/control-center/registry-index.json',import.meta.url),'utf8')),medium=index.icons.find(item=>item.path==='system/social/medium.svg');assert.equal(medium.hasArtwork,false);assert.equal(index.icons.find(item=>item.path==='layers/website/social/platforms/apple-music.svg').hasArtwork,true);
 const source=await readFile(new URL('../registry/icons/source/system/social/medium.svg',import.meta.url),'utf8');assert.match(source,/data-artwork-status="pending"/);assert.match(source,/<circle cx="12" cy="12" r="2"/);assert.equal((source.match(/<circle\b/g)||[]).length,1);assert.doesNotMatch(source,/<path\b/);assert.equal(source,await readFile(new URL('../registry/icons/public/assets/system/social/medium.svg',import.meta.url),'utf8'));
 const manifest=JSON.parse(await readFile(new URL('../registry/icons/manifests/icon-manifest.json',import.meta.url),'utf8'));assert.equal(manifest['system/social/medium'].sourcePath,'/Users/artan/Documents/Neuroartan/control-center/registry/icons/source/system/social/medium.svg');
});
