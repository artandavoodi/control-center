import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const manifestPath='assets/data/control-center/appearance-manifest.json';
const sources={
 'assets/data/control-center/appearance.json':'content/appearance.json',
 'assets/js/layers/control-center/operations/shared/appearance-values.js':'app/appearance-values.js',
 'assets/js/layers/control-center/operations/shared/appearance-markup.js':'app/appearance-markup.js',
 'assets/js/layers/control-center/operations/shared/settings-frame.js':'app/settings-frame.js',
 'assets/css/layers/control-center/shared/settings-layout.css':'app/settings-layout.css',
 'assets/css/layers/control-center/shared/workspace-tabs.css':'app/workspace-tabs.css',
 'assets/css/layers/control-center/shared/workspace-actions.css':'app/workspace-actions.css',
 'assets/css/layers/control-center/shared/artist-typography.css':'assets/css/core/01-tokens/typography.tokens.css'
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
