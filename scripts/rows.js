function showRows(arr,root=$('main'),queue=false){
 if(!queue)sf=arr
 if(!arr.length){
  if(root.classList.contains('homeLikes')){root.innerHTML='<small class="emptyLike">点击心形按钮收藏歌曲</small>';return}
  return empty(root,mode==='search'&&query?'没有找到匹配的歌曲':folder?'这里还没有歌曲':'拖入音乐文件或文件夹')
 }
 root.innerHTML='<div class="scroller songtable" role="list"></div>'
 const scroll=root.firstElementChild
 const makeRow=(t,i)=>{
  const liked=prefs.liked.includes(t.id)
  return `<div class="row ${t.id===prefs.id?'current':''}" data-id="${esc(t.id)}" data-act="${queue?'queued':'row'}" role="listitem" aria-posinset="${i+1}" aria-setsize="${arr.length}" tabindex="0">
    ${art(t)}<div><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></div>
    ${queue?'':`<small>${esc(t.album)}</small><small>${t.year||'—'}</small>${btn('like',liked?'取消喜欢':'我喜欢','heart',liked?'liked':'')}`}
    <span>${mm(t.duration)}</span>${queue?btn('dequeue','从队列移除','close'):btn('rowMenu','更多','more')}
   </div>`
 }
 const idx=queue?arr.findIndex(t=>t.id===prefs.id):-1
 if(arr.length<=120){
  scroll.innerHTML=arr.map(makeRow).join('')
  if(idx>=0)scroll.scrollTop=scroll.children[idx].offsetTop-scroll.clientHeight*.4
  return
 }
 // A fixed-height virtual list avoids materializing the whole queue to
 // scroll to a track near its end. Only the two overscan bands are renewed.
 scroll.innerHTML='<div class="tableSpace"><div class="tableBody"></div></div>'
 const space=scroll.firstElementChild,body=space.firstElementChild
 let rowHeight=0,first=-1,end=-1,raf=0,anchored=false
 function draw(){
  raf=0
  if(!scroll.isConnected)return
  const offset=scroll.scrollTop,y=Math.floor(offset/rowHeight),len=Math.ceil(scroll.clientHeight/rowHeight)
  if(first>=0&&y>=first+6&&y+len<=end-6)return
  const a=Math.max(0,y-19),b=Math.min(arr.length,y+len+19)
  if(a===first&&b===end)return
  first=a;end=b
  body.style.transform='translateY('+(rowHeight*a)+'px)'
  body.innerHTML=arr.slice(a,b).map((t,j)=>makeRow(t,a+j)).join('')
 }
 function measure(){
  if(!scroll.clientHeight)return
  const anchor=anchored?scroll.scrollTop/rowHeight:0
  if(!body.firstElementChild)body.innerHTML=makeRow(arr[0],0)
  rowHeight=body.firstElementChild.getBoundingClientRect().height||size()*(queue?46:49)
  space.style.height=arr.length*rowHeight+'px'
  scroll.scrollTop=!anchored&&idx>=0?idx*rowHeight-scroll.clientHeight*.4:anchor*rowHeight
  anchored=true;first=-1;draw()
 }
 scroll.onscroll=()=>{if(!raf)raf=requestAnimationFrame(draw)}
 const observer=new ResizeObserver(()=>{
  if(scroll.isConnected)measure()
  else{cancelAnimationFrame(raf);observer.disconnect()}
 })
 observer.observe(scroll);measure()
}
