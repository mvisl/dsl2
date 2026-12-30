/** Same-tab hints contain no draft content and confer no access. */
const KEY='dsl2-prototype-copy-continuation-v1',DRAFT='dsl2-nested-working-copy:',MAX_AGE_MS=15*60*1000;
const tokenPattern=/^[A-Za-z0-9-]{1,100}$/,valuePattern=/^[-\w:;.]{1,160}$/;
const ALLOWED=new Set(['screen','workingCopy','profile','optionsSheet','nativeTrades','f1Trades','map','view','depositContext','_mount']);
function target(search,{allowCopy=false}={}){
 const q=new URLSearchParams(search);if([...q.keys()].some(k=>!ALLOWED.has(k)||q.getAll(k).length!==1))return null;
 if(q.has('workingCopy')&&!allowCopy||q.has('record')||q.getAll('screen').length!==1)return null;
 for(const [k,v] of q)if(k!=='_mount'&&k!=='workingCopy'&&!valuePattern.test(v))return null;
 if(q.has('depositContext')&&!['current28','historical11'].includes(q.get('depositContext')))return null;
 q.delete('_mount');q.delete('workingCopy');q.sort();return q.toString();
}
function readLocal(storage,token,screen){
 if(typeof token!=='string'||!tokenPattern.test(token)||!valuePattern.test(screen))return false;
 try{const raw=storage.getItem(DRAFT+token);if(raw===null)return false;const data=JSON.parse(raw);return !!data&&data.workingCopyId===token&&data.recipe?.screenType===screen}catch{return false}
}
export function shouldResumePrototypeCopy(requested,values){return Boolean(requested)&&values.length===1&&values[0]==='1'}
export function stagePrototypeCopy({search,local,session,now=Date.now()}){
 try{session.removeItem(KEY)}catch{return false}
 const q=new URLSearchParams(search),identity=target(search,{allowCopy:true}),tokens=q.getAll('workingCopy'),screen=q.get('screen');
 if(identity===null||tokens.length!==1||!readLocal(local,tokens[0],screen)||!Number.isSafeInteger(now))return false;
 try{session.setItem(KEY,JSON.stringify({version:1,target:identity,token:tokens[0],createdAt:now}));return true}catch{return false}
}
/** Only the exact same-tab target may consume a fresh hint; missing local data never substitutes a source. */
export function consumePrototypeCopy({search,local,session,now=Date.now()}){
 let raw;try{raw=session.getItem(KEY);session.removeItem(KEY)}catch{return null}if(!raw)return null;
 try{const v=JSON.parse(raw),identity=target(search),screen=new URLSearchParams(search).get('screen');if(identity===null||v?.version!==1||v.target!==identity||!Number.isSafeInteger(now)||!Number.isSafeInteger(v.createdAt)||v.createdAt>now||now-v.createdAt>MAX_AGE_MS||!readLocal(local,v.token,screen))return null;return v.token}catch{return null}
}

// Scoped Puzzles previews carry node and family instead of screenType. Bind
// the hint to the exact route and local recipe. Only the public source route
// survives sign-in. Never put a draft UUID or a sibling override in returnTo.
function scopedTarget(path,search,owner){
 const match=/^native-family-preview\/(amount|empty-states|face-review|new-deal|switchers|trade-sequence|trades-more)\/index\.html$/.exec(path);
 if(!match)return null;
 const q=new URLSearchParams(search),node=q.get('node'),chooser=match[1]==='switchers';
 if(!/^\d{1,12}:\d{1,12}$/.test(node)||q.size!==(chooser?2:1))return null;
 if(chooser&&!['wallet','demo'].includes(q.get('family')))return null;
 if(owner!==null&&(!chooser||!/^\d{1,12}:\d{1,12}$/.test(owner)))return null;
 q.sort();
 return path+'?'+q;
}
function scopedRecipe(local,token,path,node){
 if(typeof token!=='string'||!tokenPattern.test(token))return false;
 const dir=path.split('/')[1];
 const families=dir==='trades-more'?['trades-more','settings-more']:
  [dir==='amount'?'card-amount':dir==='switchers'?'invest-chooser':dir];
 return families.some(f=>readLocal(local,token,'lab-'+f+'-puzzles-'+node.replace(':','-')));
}
// The worker never exports a local route. The page derives only its public
// source selectors after verifying that this device owns the matching copy.
export function scopedReturnPath(path,search){
 const q=new URLSearchParams(search);
 q.delete('_mount');q.delete('workingCopy');q.delete('variantNode');
 const route=scopedTarget(path,q,null);
 if(!route)throw Error('Invalid preview source');
 return 'private/'+route;
}
export function stageScopedCopy({path,search,local,session,now=Date.now()}){
 try{
  session.removeItem(KEY);
  const q=new URLSearchParams(search),token=q.get('workingCopy'),owner=q.get('variantNode');
  if([...q.keys()].some(k=>q.getAll(k).length!==1))return false;
  q.delete('_mount');q.delete('workingCopy');q.delete('variantNode');
  const target=scopedTarget(path,q,owner);
  if(!target||!Number.isSafeInteger(now)||!scopedRecipe(local,token,path,owner??q.get('node')))return false;
  session.setItem(KEY,JSON.stringify({version:2,target,token,owner,createdAt:now}));
  return true;
 }catch{return false}
}
export function consumeScopedCopy({path,search,local,session,now=Date.now()}){
 try{
  const raw=session.getItem(KEY);session.removeItem(KEY);
  const v=JSON.parse(raw);
  if(v?.version!==2||!Number.isSafeInteger(now)||!Number.isSafeInteger(v.createdAt)||
     v.createdAt>now||now-v.createdAt>MAX_AGE_MS)return null;
  const target=scopedTarget(path,search,v.owner);
  if(!target||v.target!==target||!scopedRecipe(local,v.token,path,v.owner??new URLSearchParams(search).get('node')))return null;
  return {token:v.token,owner:v.owner};
 }catch{return null}
}
