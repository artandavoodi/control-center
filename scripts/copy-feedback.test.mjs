import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';

test('every Control Center clipboard writer uses shared transient Copied confirmation',async()=>{
 const root=new URL('../assets/js/',import.meta.url),writers=[];
 for(const path of await readdir(root,{recursive:true})){
  if(!path.endsWith('.js')||/(?:^|\/)(?:dist|.*\.dist|.*theme-init)\.js$/.test(path))continue;
  const source=await readFile(new URL(path,root),'utf8'),copies=[...source.matchAll(/navigator\.clipboard\.writeText\(/g)];if(!copies.length)continue;
  writers.push(path);assert.match(source,/import\s*\{showSaveConfirmation\}\s*from ['"].*\/toast\.js['"]/,path);
  assert.equal([...source.matchAll(/showSaveConfirmation\('Copied!'/g)].length,copies.length,path+' must confirm each clipboard action');
  assert.doesNotMatch(source,/(?:textContent\s*=|return\s+)['"][^'"\n]*copied[.! ]/i,path+' must not leave permanent success text');
  assert.doesNotMatch(source,/setAttribute\(['"]aria-label['"],['"]Copied['"]\)/,path+' must keep its action label');
 }
 assert.equal(writers.length,5,'Audit newly added clipboard owners rather than silently skipping them');
});
