import{scopedTradeReferenceURL}from'./scoped-editor-links.js';
import{DEPOSIT_CONTEXTS,FCIL_WALLET_PROFILES,exactEditorSelectors}from'./editor-selectors.js';
/** Public navigation hints contain source selectors only, never auth. */
// Prototype Deposit context: exactly the values prototype/app.js accepts. A present but ambiguous or
// unknown value refuses the target instead of letting the prototype default to 28.
export{DEPOSIT_CONTEXTS,FCIL_WALLET_PROFILES};
function parseMobilePreview(url,root,dropMount,localDraft,previews,pending){
 if(!url.pathname.startsWith(root)||url.hash)return null;
 const path=url.pathname.slice(root.length);
 if(!pending&&path==='prototype/'&&url.searchParams.has('puzzleNode')){
  const q=new URLSearchParams(url.searchParams);
  if(dropMount)q.delete('_mount');
  if(q.size!==2||!/^\d{1,12}:\d{1,12}$/.test(q.get('puzzleNode'))||
     !q.has('screen')||!/^[-\w.]{1,160}$/.test(q.get('screen')))return null;
  return path+'?'+q;
 }
 const match=/^native-family-preview\/(amount|empty-states|face-review|new-deal|switchers|trade-sequence|trades-more)\/index\.html$/.exec(path);
 if(!match)return null;
 const q=new URLSearchParams(url.searchParams);
 if(dropMount)q.delete('_mount');
 const chooser=match[1]==='switchers';
 const draft=q.has('workingCopy');
 if(draft&&(!localDraft||q.has('screen')))return null;
 const saved=q.has('screen')||draft;
 if(saved&&!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(q.get(draft?'workingCopy':'screen')))return null;
 const owner=q.has('variantNode'),node=q.get('node'),family=q.get('family');
 const isNode=value=>/^\d{1,12}:\d{1,12}$/.test(value);
 if(q.size!==(chooser?2:1)+(saved?1:0)+(owner?1:0)||!isNode(node)||
    (chooser&&!['demo','wallet'].includes(family)))return null;
 if(owner&&(!chooser||!saved||!isNode(q.get('variantNode'))))return null;
 const face=match[1]==='face-review';
 // A pending link can ask for sign-in. Only a verified packet may resolve it.
 if(pending)return face||chooser?path+'?'+q:null;
 if(face&&node!==previews?.face)return null;
 if(chooser){
  const pair=previews?.[family];
  const alias=!saved&&family==='demo'&&node===previews?.demoAlias;
  if(!Array.isArray(pair)||pair.length!==2||(!alias&&!pair.includes(node)))return null;
  if(owner){
   const from=q.get('variantNode');
   if(!pair.includes(from)||(family==='wallet'&&(from!==pair[0]||node!==pair[1])))return null;
  }
 }
 return path+'?'+q;
}
export function mobilePreviewPath(url,root,dropMount=true,localDraft=false,previews){
 return parseMobilePreview(url,root,dropMount,localDraft,previews,false);
}
// This hint is deliberately separate from an accepted navigation target.
export function pendingMobilePreview(value,scope){
 try{
  const base=new URL(scope),url=new URL(value,base);
  if(url.origin!==base.origin||url.username||url.password||url.hash)return null;
  const path=parseMobilePreview(url,base.pathname+'private/',true,false,null,true);
  return path?'private/'+path:null;
 }catch{return null}
}
export function resolvePreviewHint(hints,scope,previews){
 const pending=hints.getAll('pendingPreview'),direct=hints.getAll('returnTo');
 const value=pending[0]??direct[0];
 if(!pending.length&&!direct.some(v=>pendingMobilePreview(v,scope)))return null;
 if(pending.length+direct.length===1&&!hints.has('inbox')&&!(pending.length&&hints.has('resumeCopy'))&&pendingMobilePreview(value,scope)){
  const target=sourceEntryTarget(value,scope,previews);
  if(target&&prototypeEntryPath(target))return target;
 }
 throw Error('Ссылка на экран не соответствует подключённому проекту.');
}
export function sourceEntryTarget(value,scope,previews){
 try{
  const base=new URL(scope),url=new URL(value,base),root=base.pathname+'private/';
  if(url.origin!==base.origin||url.username||url.password||url.hash)return null;
  const preview=mobilePreviewPath(url,root,true,false,previews);
  if(preview)return {returnPath:'private/'+preview};
  const comparison=scopedTradeReferenceURL(url.href,new URL('private/',base).href,{dropMount:true});if(comparison){const referencePath=comparison.slice(new URL('private/',base).href.length);return{referencePath,editorPath:'editor/?f1Trades='+new URL(comparison).searchParams.get('state'),returnPath:'private/'+referencePath}};
  if(['skeleton-guide/','skeleton-guide/index.html'].some(path=>url.pathname===root+path)){
   url.searchParams.delete('_mount');
   if(url.search)return null;
   return{review:true,reviewPath:'skeleton-guide/',returnPath:'private/skeleton-guide/'};
  }
  if(['signals/','signals/index.html'].some(path=>url.pathname===root+path)){
   const query=new URLSearchParams();
   for(const[key,value]of url.searchParams){if(key!=='node-id'||query.has(key)||!/^\d+:\d+$/.test(value))return null;query.set(key,value)}
   const path='signals/'+(query.size?'?'+query:'');return{review:true,reviewPath:path,returnPath:'private/'+path};
  }
  if(url.pathname===root+'index.html'){if(url.search&&!['?reviewMode=calibration','?reviewMode=calibration&calibrationQA=1'].includes(url.search))return null;return{review:true,reviewPath:'index.html'+url.search,returnPath:'private/index.html'+url.search}};
  if(['inbox/','inbox/index.html'].some(p=>url.pathname===root+p)){const values=url.searchParams.getAll('request');if(values.length!==1||!/^[-\w]{1,100}$/.test(values[0]))return null;return{inboxId:values[0],returnPath:'private/inbox/?request='+encodeURIComponent(values[0])}}
  // Direct editor: the exact shared selector contract (record ID, local copy with its exact parent, or one
  // native selector, with fcilWallet/depositContext only as the editor accepts them). A stale _mount is
  // discarded; any other unknown name, duplicate or incompatible set refuses the target. Never stripped
  // to the bare editor, which is only the target of a bare editor link.
  if(['editor/','editor/index.html'].some(p=>url.pathname===root+p)){
   const query=exactEditorSelectors(url.searchParams,{drop:['_mount'],allowEmpty:true});if(!query)return null;
   const search=query.size?'?'+query:'';return {editorPath:'editor/'+search,returnPath:url.pathname.slice(base.pathname.length)+search};
  }
  if(url.searchParams.has('puzzleNode'))return null;
  if(!['prototype/','prototype/index.html'].some(p=>url.pathname===root+p))return null;
  const query=new URLSearchParams();
  for(const name of ['screen','record','profile','optionsSheet','nativeTrades','f1Trades','map','view']){
   const values=url.searchParams.getAll(name);if(values.length>1)return null;
   if(values.length){if(!/^[-\w:;.]{1,160}$/.test(values[0]))return null;query.set(name,values[0])}
  }
  const returnQuery=new URLSearchParams(query);
  const contexts=url.searchParams.getAll('depositContext');if(contexts.length>1||contexts.length&&!DEPOSIT_CONTEXTS.includes(contexts[0]))return null;
  if(contexts.length)returnQuery.set('depositContext',contexts[0]);
  return {editorPath:'editor/'+(query.size?'?'+query:''),returnPath:url.pathname.slice(base.pathname.length)+(returnQuery.size?'?'+returnQuery:'')};
 }catch{return null}
}
/** Mount-relative prototype entry for a consumed target, or null for any other target. */
export function prototypeEntryPath(target){return (target?.returnPath?.startsWith('private/prototype/')||target?.returnPath?.startsWith('private/native-family-preview/'))?target.returnPath.slice('private/'.length):null}

// An older private editor silently opens its default screen for unknown mobile
// selectors. Check the verified source before consuming a link or local copy.
export function requireMobileEntrySource(path){
 if(!path)return;
 const {pathname,searchParams:q}=new URL(path,'https://local.invalid/');
 if(pathname.includes('/native-family-preview/')||['puzzle','puzzleNode','sourceFrame'].some(k=>q.has(k))){
  throw Error('Эта версия конструктора пока не поддерживает выбранный экран. Повторите загрузку после обновления.');
 }
}
