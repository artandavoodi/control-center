import {createCvAssetFixture} from './cv-asset-fixture.mjs';
import {bindCvLibrary} from '../assets/js/layers/control-center/operations/cv-library.js';
import {bindProfileDocuments} from '../assets/js/layers/control-center/operations/cv-document-links.js';

export function mountInternalDocumentFixture(){
 document.body.innerHTML='<div class="control-center-app"><main class="control-center-operations"><section class="control-center-cv"><section id="document-library"></section><section id="document-link-target"></section></section></main></div>';
 const root=document.querySelector('.control-center-cv'),fixture=createCvAssetFixture(root),{client,user,rows,objects}=fixture,baseRpc=client.rpc,baseFrom=client.from.bind(client),sources=new Map(),exports=new Map();
 client.from=table=>table==='control_center_cv_library_inventory'
  ?baseFrom('control_center_cv_files').in('id',rows.filter(row=>!exports.has(row.id)).map(row=>row.id))
  :baseFrom(table);
 const canvas=document.createElement('canvas');canvas.width=240;canvas.height=60;const ctx=canvas.getContext('2d');ctx.beginPath();ctx.moveTo(20,40);ctx.lineTo(80,10);ctx.lineTo(180,45);ctx.lineWidth=3;ctx.stroke();const signature=canvas.toDataURL('image/png').split(',')[1];
 const state={...fixture,sources,exports,saveCalls:0,exportCalls:0,failSaveAfterCommit:false,failExportAfterCommit:false,failExportBeforeCommit:false,signatureSaves:0,documentDefaults:{sender:'Synthetic Staff',signerName:'Synthetic Staff'}};
 const response=value=>({data:structuredClone(value)});
 client.rpc=async(name,args={})=>{
  if(name==='signature_library_list')return response([{id:'96000000-0000-0000-0000-000000000092',title:'Saved mark',image_base64:signature,is_default:true}]);
  if(name==='signature_library_save'){state.signatureSaves++;return response('96000000-0000-0000-0000-000000000092');}
  if(name==='control_center_set_cv_file_visibility'){
   const file=rows.find(file=>file.id===args.target&&file.account_id===fixture.session.user?.id);
   if(!file||file.revision!==args.expected_revision)return {error:{code:'40001'}};
   file.public_visible=args.visible;file.revision++;return response(file.revision);
  }
  if(['control_center_internal_document_list','control_center_internal_document_archived'].includes(name))return response([...sources.values()].filter(row=>Boolean(row.archived)===(name==='control_center_internal_document_archived')).slice(args.page_offset,args.page_offset+50).map(row=>({id:row.id,title:row.content.title,category:row.content.category,revision:row.revision,updated_at:row.updated_at,export_file_id:row.export_file_id,export_revision:row.export_revision})));
  if(name==='control_center_internal_document_read'){if(state.failReadOnce){state.failReadOnce=false;return {error:{message:'Read interrupted'}};}const row=sources.get(args.target);return response(row&&!row.archived?row:null);}
  if(name==='control_center_internal_document_save'){
   state.saveCalls++;if(state.legacyProfileLinks&&Object.hasOwn(args.value,'profileUrl'))return {error:{code:'22023',message:'Invalid internal document'}};
   const previous=sources.get(args.target);if(previous&&previous.revision!==args.expected_revision)return {error:{code:'40001'}};
   const row={...previous,id:args.target,content:structuredClone(args.value),revision:(previous?.revision||0)+1,updated_at:'2026-12-22T10:00:00Z'};sources.set(row.id,row);if(state.failSaveAfterCommit){state.failSaveAfterCommit=false;return {error:{message:'Unknown result'}};}return response(row);
  }
  if(name==='control_center_internal_document_export'){
   state.exportCalls++;if(state.failExportBeforeCommit){state.failExportBeforeCommit=false;return {error:{message:'Export failed'}};}
   const row=sources.get(args.target),file=rows.find(file=>file.id===args.file_id),blob=objects.get('control-center-cv-files/'+user.id+'/'+args.file_id);if(!row||row.revision!==args.expected_revision||!file||!blob||file.public_visible)throw Error('Invalid synthetic export');const existing=exports.get(args.file_id);if(existing){if(existing.document_id!==row.id||existing.revision!==row.revision)return {error:{code:'40001'}};return response(row);}exports.set(args.file_id,{document_id:row.id,revision:row.revision});Object.assign(row,{export_file_id:args.file_id,export_revision:row.revision});if(state.failExportAfterCommit){state.failExportAfterCommit=false;if(state.failExportRecoveryRead)state.failReadOnce=true;return {error:{message:'Unknown export result'}};}return response(row);
  }
  if(name==='control_center_internal_document_archive'){const row=sources.get(args.target);if(!row||row.revision!==args.expected_revision)return {error:{code:'40001'}};row.archived=true;row.revision++;return response(true);}
  if(name==='control_center_internal_document_restore'){const row=sources.get(args.target);if(!row?.archived||row.revision!==args.expected_revision)return {error:{code:'40001'}};row.archived=false;row.revision++;if(state.failRestoreAfterCommit){state.failRestoreAfterCommit=false;return {error:{message:'Unknown restore result'}};}return response(true);}
  return baseRpc(name,args);
 };
 const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),icon=()=>'<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/></svg>';
 const refresh=bindCvLibrary({host:document.getElementById('document-library'),client,user,e:escape,icon,isCurrent:()=>true,documentDefaults:()=>state.documentDefaults});refresh();
 const links=bindProfileDocuments({host:root,client,user,initial:{},changed:()=>{},e:escape,icon,isCurrent:()=>true});links.bind(document.getElementById('document-link-target'),[]);state.links=links;window.internalFixture=state;return state;
}
