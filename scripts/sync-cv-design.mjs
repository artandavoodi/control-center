import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const target='assets/data/control-center/cv-preview.json',source='../artanrecords-studio';
const shared={'assets/js/layers/control-center/operations/shared/colour-field.js':'app/colour-field.js','assets/css/layers/control-center/shared/colour-field.css':'app/colour-field.css'};
shared['assets/js/layers/control-center/operations/shared/preview-viewport.js']='app/preview-viewport.js';
shared['assets/css/layers/control-center/shared/preview-viewport.css']='app/preview-viewport.css';
shared['assets/js/layers/control-center/operations/shared/logo-asset.js']='app/logo-asset.js';
shared['assets/js/layers/control-center/operations/shared/nationality-picker.js']='app/shared/nationality-picker.js';
shared['assets/css/layers/control-center/shared/nationality-picker.css']='app/shared/nationality-picker.css';
shared['assets/data/control-center/nationalities.json']='content/nationalities.json';
if(process.argv.includes('--sync')){
 const revision=execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const read=path=>JSON.parse(execFileSync('git',['-C',source,'show',revision+':'+path],{encoding:'utf8'}));
 const editor=read('content/editor.json'),account=read('content/account.json'),graphics=read('content/graphics.json');
 const logo={maxBytes:graphics.maxBytes,maxDimension:graphics.maxDimension,exportDimension:graphics.exportDimension};
 const colours={defaultColors:graphics.defaultColors,icon:account.icons.appearance};
 const views=editor.views.map(view=>({...view,icon:account.icons[view.icon]}));
 const files={};for(const [destination,path]of Object.entries(shared)){const bytes=execFileSync('git',['-C',source,'show',revision+':'+path]);await writeFile(destination,bytes);files[destination]={source:path,sha256:createHash('sha256').update(bytes).digest('hex')};}
 await writeFile(target,JSON.stringify({source:'artandavoodi/artanrecords-studio',revision,views,logo,colours,files,sha256:createHash('sha256').update(JSON.stringify(views)).digest('hex')},null,2)+'\n');
}else{const value=JSON.parse(await readFile(target));if(createHash('sha256').update(JSON.stringify(value.views)).digest('hex')!==value.sha256)throw Error('Studio preview configuration drift');for(const file of Object.keys(shared))if(createHash('sha256').update(await readFile(file)).digest('hex')!==value.files[file].sha256)throw Error('Studio colour control drift: '+file);}
