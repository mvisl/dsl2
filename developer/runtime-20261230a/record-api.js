/** Legacy read routes backed by consistent private GitHub snapshots. */
import{SAVE_STAGES,SAVE_REASONS,WRITE_OUTCOMES}from'./screen-writer.js?v=save-diagnostics2';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers});
// Only the fixed stage, reason and write-outcome codes ever leave the writer; anything else is dropped.
const saveDiagnostic=error=>{const d=error?.saveDiagnostic;return d&&SAVE_STAGES.includes(d.stage)&&SAVE_REASONS.includes(d.reason)&&WRITE_OUTCOMES.includes(d.writeOutcome)?{stage:d.stage,reason:d.reason,writeOutcome:d.writeOutcome}:null};
export function createRecordAPI({reader,origin,mobileEditors,mobileAuthority,decisionWriter,screenWriter,resourceCapabilities,designCapabilities,onSaveDiagnostic=()=>{}}={}){
 if(typeof reader?.snapshot!=='function'||new URL(origin).origin!==origin)throw Error('Record reader and exact origin required');
 const editors=Array.isArray(mobileEditors)&&mobileEditors.length>0&&mobileEditors.length<=500&&
  mobileEditors.every(key=>typeof key==='string'&&/^lab-[a-z-]+-puzzles-\d+-\d+$/.test(key))?new Set(mobileEditors):null;
 return async request=>{
  const url=new URL(request.url);if(url.origin!==origin)return null;
  const route=url.pathname;
  if(route==='/api/design/capabilities'){
   if(!['GET','HEAD'].includes(request.method))return json({error:'Read-only capability route'},405);
   if(typeof designCapabilities!=='function')return json({error:'Design capabilities are not configured'},404);
   const value=await designCapabilities();
   return request.method==='HEAD'?new Response(null,{headers:{...headers,'Content-Type':'application/json'}}):json(value);
  }
  if(route==='/api/design/puzzle-screens'&&editors){
   if(!['GET','HEAD'].includes(request.method))return json({error:'Read-only capability route'},405);
   return request.method==='HEAD'?new Response(null,{headers}):json([...editors]);
  }
  if(route==='/api/design/resource-capabilities'){
   if(!['GET','HEAD'].includes(request.method))return json({error:'Read-only capability route'},405);
   if(typeof resourceCapabilities!=='function')return json({error:'Selected native resources are not mounted'},404);
   const capabilities=await resourceCapabilities();
   const value={schemaVersion:1,selectedOptionsProfiles:capabilities?.selectedOptionsProfiles===true};
   if(editors){
    value.mobilePuzzlesMap=true;
    value.faceButtonText=editors.has(mobileAuthority?.faceButtonText);
    value.puzzleAccountDigits=editors.has(mobileAuthority?.puzzleAccountDigits);
   }
   return request.method==='HEAD'?new Response(null,{headers:{...headers,'Content-Type':'application/json'}}):json(value);
  }
  if(route!=='/api/screens'&&!route.startsWith('/api/screens/')&&route!=='/api/decisions')return null;
  if(request.method==='POST'&&route==='/api/screens'&&screenWriter){
   if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return json({error:'JSON variant required',saved:false},415);
   let payload;try{const bytes=await request.arrayBuffer();if(bytes.byteLength>500000)return json({error:'Variant is too large',saved:false},413);payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({error:'Invalid variant JSON',saved:false},400)}
   let saved;try{saved=await screenWriter.save(payload,{signal:request.signal})}catch(error){const diagnostic=saveDiagnostic(error);try{onSaveDiagnostic(diagnostic)}catch{}return json({error:[400,403,409].includes(error?.status)?error.message:'GitHub variant save could not be confirmed. Keep the original operation.',saved:false,...diagnostic?{diagnostic}:{}},[400,401,403,409,429].includes(error?.status)?error.status:503)}
   try{onSaveDiagnostic({saved:true})}catch{}return json(saved,201)
  }
  if(request.method==='POST'&&route==='/api/decisions'&&decisionWriter){
   if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return json({error:'JSON answer required',saved:false},415);
   let payload;try{const bytes=await request.arrayBuffer();if(bytes.byteLength>1900000)return json({error:'Answer document is too large',saved:false},413);payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({error:'Invalid answer JSON',saved:false},400)}
   try{return json(await decisionWriter.save(payload,{signal:request.signal}))}catch(error){return json({error:[400,403,409].includes(error?.status)?error.message:'GitHub save could not be confirmed. Keep your draft and reload.',saved:false},[400,401,403,409,429].includes(error?.status)?error.status:503)}
  }
  if(!['GET','HEAD'].includes(request.method))return json({error:'GitHub record writes are not connected yet. Keep your draft.',saved:false},501);
  try{
   const state=await reader.snapshot({signal:request.signal});let value;
   if(route==='/api/decisions')value=state.decisions;
   else if(route==='/api/screens')value=state.screenStore;
   else{
    let id;try{id=decodeURIComponent(route.slice('/api/screens/'.length))}catch{return json({error:'Invalid screen identity'},400)}
    if(!id||id.includes('/')||id.includes('\\'))return json({error:'Invalid screen identity'},400);
    const screen=state.screenStore.screens.find(record=>record.id===id)||state.archivedScreens?.find(item=>item.record.id===id)?.record;
    if(!screen)return json({error:'Screen not found'},404);
    value={screen,revision:state.screenStore.revision};
   }
   if(request.method==='HEAD')return new Response(null,{headers:{...headers,'Content-Type':'application/json'}});
   return json(value);
  }catch(error){return json({error:'Private GitHub records unavailable; existing work is unchanged'},[401,403,404,429].includes(error?.status)?error.status:503)}
 };
}
