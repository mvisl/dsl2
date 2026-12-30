import {sourceEntryTarget,pendingMobilePreview} from './runtime-20261230a/entry-target.js';
import {stagePrototypeCopy,stageScopedCopy,scopedReturnPath} from './runtime-20261230a/prototype-copy-continuation.js';

// First visit, before the private worker has ever been installed.
const scope=new URL('./',import.meta.url),entry=new URL('workspace-preview.html',scope);
const target=sourceEntryTarget(location.href,scope),pending=pendingMobilePreview(location.href,scope);
const path=location.pathname.slice(new URL('private/',scope).pathname.length);
const scoped=path.startsWith('native-family-preview/');
const link=document.getElementById('workspace-entry'),notice=document.querySelector('p');
if(target)entry.searchParams.set('returnTo',target.returnPath);
if(pending)entry.searchParams.set('pendingPreview',pending);
if((scoped||target?.returnPath.startsWith('private/prototype/'))&&new URLSearchParams(location.search).has('workingCopy')){
 if(notice)notice.textContent='Локальный черновик по этой ссылке не откроется. Вернитесь к нему на устройстве, где он создан.';
 try{
  const stage=scoped?stageScopedCopy:stagePrototypeCopy;
  if(stage({path,search:location.search,local:localStorage,session:sessionStorage})){
   if(scoped)entry.searchParams.set('returnTo',scopedReturnPath(path,location.search));
   entry.searchParams.set('resumeCopy','1');
   if(notice)notice.textContent='После входа откроется локальный черновик на этом устройстве.';
  }
 }catch{/* Storage may be disabled. Do not promise recovery. */}
}
link.href=entry.href;
