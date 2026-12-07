import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCv,cvBlocks} from '../assets/js/layers/control-center/operations/cv-model.js';
test('CV content never inherits staff permissions or private identity fields',()=>{
 const cv=normalizeCv({display_name:'  Public Name  ',date_of_birth:'1990-01-01',account_id:'private-id',permissions:['staff.manage'],experience:[{title:'Designer',salary:'private',description:'Original text'}]});
 assert.equal(cv.display_name,'Public Name');assert(!('date_of_birth' in cv));assert(!('account_id' in cv));assert(!('permissions' in cv));assert(!('salary' in cv.experience[0]));assert.equal(cv.experience[0].description,'Original text');
});
test('CV normalization bounds content without inventing employment or education',()=>{
 const cv=normalizeCv({display_name:'Name',summary:'x'.repeat(6000),experience:Array.from({length:110},()=>({title:'Original role'})),education:null});
 assert.equal(cv.summary.length,5000);assert.equal(cv.experience.length,100);assert.deepEqual(cv.education,[]);assert.deepEqual(cv.certifications,[]);assert.equal(cv.email,'');
});
test('One content projection supplies document and PDF views',()=>{
 const blocks=cvBlocks(normalizeCv({display_name:'Name',experience:[{title:'Designer',organization:'Example',start:'2024',end:'Present'}]}),[{id:'experience',label:'Experience'}]);
 assert.equal(blocks[1].title,'Experience');assert.match(blocks[1].text,/2024 – Present/);assert(!JSON.stringify(blocks).includes('undefined'));
});
