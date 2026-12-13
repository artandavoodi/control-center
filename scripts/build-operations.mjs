import {build as bundle} from 'esbuild';
import {readFile,readdir,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {execFileSync} from 'node:child_process';
import {publishOutput,writeIfChanged} from './publish-output.mjs';
async function build(options){const result=await bundle({...options,loader:{'.ttf':'binary'},plugins:[{name:'embedded-document-sources',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));build.onLoad({filter:/agreement-print\.css$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}],write:false});for(const file of result.outputFiles)await writeIfChanged(file.path,file.contents);}
execFileSync(process.execPath,['scripts/sync-account.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/sync-agreements.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/sync-design.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/sync-appearance.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/sync-cv-design.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-registry.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['scripts/build-roles.mjs'],{stdio:'inherit'});
const buildHash=createHash('sha256').update(await readFile('package.json'));
for(const directory of ['assets/js/layers/control-center/operations','assets/css/layers/control-center','assets/data/control-center']){
 for(const path of (await readdir(directory,{recursive:true})).filter(path=>/\.(?:js|css|json)$/.test(path)&&!['dist.js','public-cv.dist.js','theme-init.js','public-theme-init.js'].includes(path)).sort()){
  buildHash.update(directory+'/'+path+'\0').update(await readFile(directory+'/'+path));
 }
}
const buildRevision=buildHash.digest('hex').slice(0,16);
await build({entryPoints:['assets/js/layers/control-center/operations/main.js'],bundle:true,format:'esm',target:['safari16','chrome110'],outfile:'assets/js/layers/control-center/operations/dist.js',minify:true,define:{__CONTROL_BUILD_REVISION__:JSON.stringify(buildRevision),__CONTROL_ASSET_REVISION__:JSON.stringify(createHash('sha256').update(await readFile('assets/data/control-center/registry-index.json')).digest('hex').slice(0,16))}});
await build({entryPoints:['assets/js/layers/control-center/operations/public-cv.js'],bundle:true,format:'esm',target:['safari16','chrome110'],outfile:'assets/js/layers/control-center/operations/public-cv.dist.js',minify:true,define:{__CONTROL_ASSET_REVISION__:JSON.stringify(createHash('sha256').update(await readFile('assets/data/control-center/registry-index.json')).digest('hex').slice(0,16))}});
await build({entryPoints:['assets/js/layers/control-center/operations/theme.js'],bundle:true,format:'iife',target:['safari16','chrome110'],outfile:'assets/js/layers/control-center/operations/theme-init.js',minify:true});
await build({entryPoints:['assets/js/layers/control-center/operations/cv-theme-init.js'],bundle:true,format:'iife',target:['safari16','chrome110'],outfile:'assets/js/layers/control-center/operations/public-theme-init.js',minify:true});
const config=JSON.parse(await readFile('assets/data/control-center/operations.json','utf8'));
const help=JSON.parse(await readFile('assets/data/control-center/help.json','utf8'));
const helpVersion=JSON.parse(await readFile('package.json','utf8')).version;
const helpGuide=['# Control Center Help',`Version ${helpVersion} · Build ${buildRevision}`,'Generated from `assets/data/control-center/help.json`. Do not edit this document directly.',...help.sections.flatMap(section=>['## '+section.title,...section.links.flatMap(link=>['### '+link.label,link.description||'',...(link.body||[])])]),'## '+help.about.title,help.about.description,help.about.access].join('\n\n')+'\n';
await writeIfChanged('docs/help-center.md',Buffer.from(helpGuide));
// Publish only the staff client and its explicit public dependencies, never the repository.
const files=['index.html','CNAME','assets/js/layers/control-center/operations/dist.js','assets/js/layers/control-center/operations/theme-init.js','assets/css/layers/control-center/operations.css','assets/css/layers/control-center/shared/themes.css','assets/css/layers/control-center/shared/loaders.css','assets/css/layers/control-center/shared/close-button.css','assets/data/control-center/registry-index.json',...Object.values(JSON.parse(await readFile('registry/icons/manifests/icon-manifest.json','utf8'))).map(item=>'registry/icons/public/assets/'+item.path),'assets/css/layers/control-center/00-orchestrator/00-control-center-all.css','registry/tokens/manifests/control-center.tokens.css',...Object.values(config.chrome).map(path=>'registry/icons/public/assets/'+path),...config.navigation.map(item=>'registry/icons/public/assets/'+item.icon),...config.accountMenu.map(item=>'registry/icons/public/assets/'+item.icon)];
const output=publishOutput('_site');
await output.write('assets/licenses/LIBERATION.txt',await readFile('node_modules/pdfjs-dist/standard_fonts/LICENSE_LIBERATION'));
await output.write('assets/licenses/NOTO.txt',await readFile('assets/js/layers/control-center/operations/shared/Noto-LICENSE.txt'));
files.push('assets/js/layers/control-center/operations/public-cv.dist.js');
files.push('assets/js/layers/control-center/operations/public-theme-init.js');
files.push('assets/css/layers/control-center/shared/toggle.css','assets/css/layers/control-center/shared/toast.css','assets/css/layers/control-center/shared/profile-media-action.css','assets/brand/email-wordmark.png');
files.push(...['profile-media-editor.css','icons.css','slider.css','buttons.css','utilities.css'].map(name=>'assets/css/layers/control-center/shared/'+name));
// An allowlisted stylesheet owns its local imports; publish the complete dependency tree.
for(let index=0;index<files.length;index++){
 const file=files[index];if(!file.endsWith('.css'))continue;
 const css=await readFile(file,'utf8');
 for(const match of css.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?\s*;/g)){
  if(/^(?:https?:|\/\/|data:)/i.test(match[1]))continue;
  const dependency=posix.normalize(posix.join(posix.dirname(file),match[1]));
  if(!/^(assets|registry)\/.+\.css$/.test(dependency))throw Error('Unregistered stylesheet dependency: '+dependency);
  if(!files.includes(dependency))files.push(dependency);
 }
}
let shell=await readFile('index.html','utf8');
const stylesheetAssets=new Map();
async function stylesheet(file,ancestors=[]){
 if(ancestors.includes(file))throw Error('Circular stylesheet import: '+file);
 if(stylesheetAssets.has(file))return stylesheetAssets.get(file);
 let css=await readFile(file,'utf8');
 for(const match of css.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?\s*;/g)){
  if(/^(?:https?:|\/\/|data:)/i.test(match[1]))continue;
  const dependency=posix.normalize(posix.join(posix.dirname(file),match[1])),child=await stylesheet(dependency,[...ancestors,file]);
  const relative=posix.relative(posix.dirname(file),child.destination);
  css=css.replace(match[0],`@import url('${relative.startsWith('.')?relative:'./'+relative}');`);
 }
 const digest=createHash('sha256').update(css).digest('hex').slice(0,16),asset={destination:file.replace(/\.css$/,`-${digest}.css`),css};
 stylesheetAssets.set(file,asset);return asset;
}
for(const file of files){
 if(file==='index.html')continue;
 if(file.endsWith('.css')){
  const asset=await stylesheet(file);shell=shell.replace('./'+file,'./'+asset.destination);
  await output.write(asset.destination,asset.css);continue;
 }
 let destination=file;
 if(['dist.js','public-cv.dist.js','theme-init.js','public-theme-init.js'].some(name=>file==='assets/js/layers/control-center/operations/'+name)){
  const digest=createHash('sha256').update(await readFile(file)).digest('hex').slice(0,16);
  destination=file.replace(/\.(js|css)$/,`-${digest}.$1`);
  shell=shell.replace('./'+file,'./'+destination);
 }
 await output.write(destination,await readFile(file));
}
await output.write('index.html',shell);
const publicEntry='assets/js/layers/control-center/operations/public-cv.dist.js';
const publicHash=createHash('sha256').update(await readFile(publicEntry)).digest('hex').slice(0,16);
const publicShell=(source,entry,themeEntry='assets/js/layers/control-center/operations/public-theme-init.js')=>source.replace(/src="[^"]*\/operations\/theme-init[^"/]*\.js"/,`src="/${themeEntry}"`).replace(/src="[^"]*\/operations\/dist[^"/]*\.js"/,`src="/${entry}"`).replaceAll('"./assets/','"/assets/').replace('<title>Control Center</title>','<title>Profile</title>').replace('Enable JavaScript to sign in to Control Center.','Enable JavaScript to view this CV.');
await mkdir('cv',{recursive:true});
await mkdir('profile',{recursive:true});
await writeIfChanged('profile/index.html',Buffer.from(publicShell(await readFile('index.html','utf8'),publicEntry)));
await output.write('profile/index.html',publicShell(shell,publicEntry.replace(/\.js$/,`-${publicHash}.js`),'assets/js/layers/control-center/operations/public-theme-init-'+createHash('sha256').update(await readFile('assets/js/layers/control-center/operations/public-theme-init.js')).digest('hex').slice(0,16)+'.js'));
await writeIfChanged('cv/index.html',Buffer.from(publicShell(await readFile('index.html','utf8'),publicEntry)));
await output.write('cv/index.html',publicShell(shell,publicEntry.replace(/\.js$/,`-${publicHash}.js`),'assets/js/layers/control-center/operations/public-theme-init-'+createHash('sha256').update(await readFile('assets/js/layers/control-center/operations/public-theme-init.js')).digest('hex').slice(0,16)+'.js'));
await output.prune();
