import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePortfolio,portfolioUrl,portfolioProjectLink,mergePortfolioRows} from '../assets/js/layers/control-center/operations/portfolio-model.js';

const id='96280300-0000-0000-0000-000000000001';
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
