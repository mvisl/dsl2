import {stagePrototypeCopy,stageScopedCopy,scopedReturnPath} from './prototype-copy-continuation.js';
const link=document.querySelector('a'),notice=document.querySelector('p');
try{
 const path=location.pathname.split('/private/').pop();
 const stage=path.startsWith('native-family-preview/')?stageScopedCopy:stagePrototypeCopy;
 if(link&&notice&&stage({path,search:location.search,local:localStorage,session:sessionStorage})){
  const next=new URL(link.href);
  if(stage===stageScopedCopy)next.searchParams.set('returnTo',scopedReturnPath(path,location.search));
  next.searchParams.set('resumeCopy','1');link.href=next.href;
  notice.textContent='После входа откроется локальный черновик на этом устройстве.';
 }
}catch{/* Keep the existing explicit recovery notice. */}
