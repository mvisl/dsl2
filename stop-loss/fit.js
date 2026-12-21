const screenLayout=document.querySelector('main')
function fitScreen(){
 const root=screenLayout
 root.style.zoom=''
 root.style.removeProperty('--available')
 root.classList.remove('tight','short')
 const reading=root.querySelector('.reading')
 const landscape=getComputedStyle(root).display==='grid'
 const excess=()=>landscape?
  Math.max(0,...['article','.hero'].map(s=>{
   const el=root.querySelector(s)
   return el.offsetHeight-parseFloat(getComputedStyle(root).gridTemplateRows.split(' ')[1])
  })):Math.max(0,Math.ceil(root.querySelector("article").getBoundingClientRect().bottom-reading.getBoundingClientRect().bottom-.1))
 if(!landscape&&excess()>0&&innerHeight>630)root.classList.add('tight')
 if(!landscape&&excess()>0)root.classList.add('tight','short')
 // Extreme custom sizes can be smaller than the minimum content footprint.
 const extra=excess()
 if(extra>0){
  const needed=innerHeight+extra+2
  root.style.setProperty('--available',needed+'px')
  root.style.zoom=innerHeight/needed
 }
}
addEventListener('resize',fitScreen)
fitScreen()
