import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../assets/data/control-center/portfolio.json' with {type:'json'};
import {normalizePortfolio,portfolioUrl,portfolioShowcaseUrl,portfolioVideoSource,portfolioProjectLink,mergePortfolioRows} from '../assets/js/layers/control-center/operations/portfolio-model.js';

const id='96280300-0000-0000-0000-000000000001';
test('Video loading uses its governed video slot and does not imply automatic playback',()=>{
 assert.equal(config.blockTypes.find(type=>type.id==='video').icon,'core/media/capture/video.svg');assert.equal(config.icons.play,'core/media/capture/video.svg');assert.equal(config.showcase.videoPlay,'Load video');assert.match(config.showcase.videoConsent,/player controls/);
});
test('Portfolio normalizes bounded content without storing media URLs',()=>{
 const value=normalizePortfolio({title:' Project ',tags:['Design','design',' Web '],cover_file:id,blocks:[{id,type:'image',file_id:id,url:'https://private.example/file'},{type:'unknown'}],position:-2});
 assert.equal(value.title,'Project');assert.deepEqual(value.tags,['Design','Web']);assert.equal(value.position,0);assert.equal(value.blocks.length,1);assert.equal(value.blocks[0].file_id,id);assert.equal(value.blocks[0].url,undefined);
});
test('Project links reject unsafe schemes and credentials and preserve profile references',()=>{
 for(const value of ['javascript:alert(1)','https://user:pass@example.com/'])assert.equal(portfolioUrl(value),'');
 const url=new URL(portfolioProjectLink('https://control.artan.live/profile/?ref=abc',id));assert.equal(url.searchParams.get('ref'),'abc');assert.equal(url.searchParams.get('project'),id);assert.equal(portfolioProjectLink('https://example.com','bad'),'');
});
test('PDF project projection preserves legacy rows and links published case studies',()=>{
 const rows=mergePortfolioRows([{id:'legacy',title:'Earlier project'},{id,title:'Old copy'}],[{id,content:{title:'Case study',client:'Client',role:'Designer',summary:'Overview'}}],{profileUrl:'https://control.artan.live/profile/?ref=abc'});
 assert.equal(rows.length,2);assert.equal(rows[0].id,'legacy');assert.equal(rows[1].title,'Case study');assert.equal(rows[1].organization,'Client');assert.match(rows[1].url,/project=/);assert.equal(rows[1].visible,true);
});
test('Video sources are explicit HTTPS providers or direct video, never arbitrary embeds',()=>{
 for(const value of ['https://youtube.com/watch?v=dQw4w9WgXcQ','https://youtu.be/dQw4w9WgXcQ','https://www.youtube.com/shorts/dQw4w9WgXcQ'])assert.deepEqual(portfolioVideoSource(value),{kind:'youtube',src:'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'});
 assert.deepEqual(portfolioVideoSource('https://vimeo.com/123456'),{kind:'vimeo',src:'https://player.vimeo.com/video/123456'});
 assert.equal(portfolioVideoSource('https://youtube.com/watch?v=abc123DEF45&v=xyz123ABC45'),null);
 assert.equal(normalizePortfolio({blocks:[{id,type:'video',url:'https://youtube.com/watch?%76=abc123DEF45&feature=shared'}]}).blocks[0].url,'https://www.youtube-nocookie.com/embed/abc123DEF45');
 assert.deepEqual(portfolioVideoSource('https://cdn.example.test/demo.WEBM?token=x'),{kind:'file',src:'https://cdn.example.test/demo.WEBM?token=x'});
 for(const url of ['http://example.test/a.mp4','https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ','https://user:pass@youtube.com/watch?v=dQw4w9WgXcQ','https://youtube.com/watch?v=wrong','https://vimeo.com/example','https://example.test/embed','https://youtube.com:8080/watch?v=dQw4w9WgXcQ','javascript:alert(1)'])assert.equal(portfolioVideoSource(url),null,url);
 assert.equal(portfolioShowcaseUrl('http://example.test'),'');assert.equal(portfolioShowcaseUrl('example.test'),'https://example.test/');
});
test('Showcases and galleries retain bounded structured content and only Library references',()=>{
 const value=normalizePortfolio({layout:'gallery',featured:true,year:'2026',cover_position:200,blocks:[{id,type:'heading',text:' Context '},{id,type:'gallery',layout:'stack',items:[{file_id:id,alt:'Accessible image',caption:'Caption',url:'https://signed.example/private'},{file_id:'invalid'}]},{id,type:'image',file_id:id,alt:'Image text'},{id,type:'application',url:'https://example.test/app',file_id:id,title:' App ',description:'Description',html:'<script/>'}]});
 assert.equal(value.layout,'gallery');assert.equal(value.featured,true);assert.equal(value.cover_position,100);assert.equal(value.blocks[0].text,'Context');assert.deepEqual(value.blocks[1].items,[{file_id:id,alt:'Accessible image',caption:'Caption'}]);assert.equal(value.blocks[2].alt,'Image text');assert.equal(value.blocks[3].title,'App');assert.equal(value.blocks[3].html,undefined);
 const legacy=normalizePortfolio({title:'Legacy'});assert.equal(legacy.layout,'editorial');assert.equal(legacy.cover_position,50);assert.equal(legacy.featured,false);assert.equal(legacy.year,'');
});
