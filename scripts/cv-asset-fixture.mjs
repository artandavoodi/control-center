export function createCvAssetFixture(host){
 const user={id:'96000000-0000-0000-0000-000000000091'},session={user},rows=[],objects=new Map(),counts={uploads:0,reclassified:0};
 const client={auth:{getUser:async()=>({data:{user:session.user}})},from:()=>{
  let mode='select',value,filters=[];
  const matches=row=>filters.every(([key,test])=>test(row[key]??null));
  const execute=()=>{
   if(mode==='insert'){
    if(rows.some(row=>row.account_id===value.account_id&&row.asset_kind===value.asset_kind&&row.content_sha256&&row.content_sha256===value.content_sha256))return {error:{code:'23505'}};
    const data={...value,id:crypto.randomUUID(),account_id:user.id,revision:1,public_visible:false};rows.push(data);mode='select';filters=[['id',id=>id===data.id]];return {data:[data]};
   }
   const data=rows.filter(matches);if(mode==='delete')for(const row of data)rows.splice(rows.indexOf(row),1);return {data};
  };
  const query={select:()=>query,eq:(key,value)=>{filters.push([key,item=>item===value]);return query;},in:(key,values)=>{filters.push([key,item=>values.includes(item)]);return query;},is:(key,value)=>{filters.push([key,item=>item===value]);return query;},order:()=>query,insert:data=>{mode='insert';value=data;return query;},delete:()=>{mode='delete';return query;},range:async(start,end)=>{const result=execute();return {...result,data:result.data?.slice(start,end+1)};},single:async()=>{const result=execute();return {...result,data:result.data?.[0]};},maybeSingle:async()=>{const result=execute();return {...result,data:result.data?.[0]||null};},then:(resolve,reject)=>Promise.resolve(execute()).then(resolve,reject)};return query;
 },rpc:async(name,args)=>{
  if(name==='control_center_update_cv_file'){const row=rows.find(row=>row.id===args.target&&row.account_id===session.user.id);if(!row||row.revision!==args.expected_revision)return {error:{code:'40001'}};Object.assign(row,{filename:args.new_filename,description:args.new_description,revision:row.revision+1});return {data:row.revision};}
  if(name!=='control_center_reconcile_cv_asset')throw Error('Unexpected fixture RPC');const row=rows.find(row=>row.id===args.target&&row.account_id===session.user.id);if(!row||row.revision!==args.expected_revision)return {error:{code:'40001'}};
  Object.assign(row,{asset_kind:args.new_kind,content_sha256:args.content_hash,revision:row.revision+1});counts.reclassified++;return {data:row.id};
 },storage:{from:bucket=>({upload:async(path,file)=>{objects.set(bucket+'/'+path,file);counts.uploads++;return {};},download:async path=>objects.has(bucket+'/'+path)?{data:objects.get(bucket+'/'+path)}:{error:{statusCode:404}},remove:async paths=>{for(const path of paths)objects.delete(bucket+'/'+path);return {};}})}};
 return {client,user,session,rows,objects,counts,context:{client,user,isCurrent:()=>true,host}};
}
