import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const manifestPath='assets/data/control-center/appearance-manifest.json';
const sources={
 'assets/data/control-center/appearance.json':'content/appearance.json',
 'assets/js/layers/control-center/operations/shared/appearance-values.js':'app/appearance-values.js'
};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
if(process.argv.includes('--sync')){
 const root='../artanrecords-studio',revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),files={};
 for(const [target,source] of Object.entries(sources)){
  const bytes=execFileSync('git',['-C',root,'show',revision+':'+source]);
  await writeFile(target,bytes);files[target]={source,sha256:hash(bytes)};
 }
 await writeFile(manifestPath,JSON.stringify({source:'artandavoodi/artanrecords-studio',revision,files},null,2)+'\n');
}else{
 const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
 for(const target of Object.keys(sources))if(hash(await readFile(target))!==manifest.files[target]?.sha256)throw Error('Shared appearance source drift: '+target);
}
