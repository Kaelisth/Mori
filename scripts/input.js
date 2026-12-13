// Direct manipulation follows the pointer, then hands the fractional pose to the spring.
let wheelRest=0,wheelLastSign=0,wheelTime=-1000,wordDrag,playerDrag
function overTimeline(x){
 const r=$('#timeline').getBoundingClientRect()
 return clamp((x-r.left)/r.width)*(albumList.length-1)
}
document.addEventListener('pointerdown',e=>{
 skipClick=false
 if(e.button!==0||!e.isPrimary)return
 const target=e.target.closest('#shelf,#timeline,#words,#handle')
 if(!target||overlay||popup)return
 if(target.id==='words'){
  if(words.length&&currentLyric>=0&&!e.target.closest('[data-act]'))wordDrag={y:e.clientY,start:previewIndex>=0?previewIndex:currentLyric,target,unit:size()}
  return
 }
 if(target.id==='handle'){
  playerDrag={y:e.clientY,origin:transitionPlayer.pose.x};return
 }
 const line=target.id==='timeline'
 dragShelf={line,x:e.clientX,i:bookcase.center,unit:size(),target,t:e.timeStamp,speed:0,last:e.clientX}
 if(line){
  target.setPointerCapture(e.pointerId)
  shelf(Math.round(overTimeline(e.clientX)))
 }
})
document.addEventListener('pointermove',e=>{
 if(!e.isPrimary||!(e.buttons&1))return
 if(playerDrag&&expanded){
  const d=e.clientY-playerDrag.y
  if(d>6||skipClick){
   if(!skipClick)$('#handle').setPointerCapture(e.pointerId)
   skipClick=true;transitionPlayer.drag(clamp(playerDrag.origin-d/Math.max(140,innerHeight*.66)))
  }
  return
 }
 if(wordDrag){
  const d=(wordDrag.y-e.clientY)/wordDrag.unit
  if(Math.abs(d)>5||skipClick){
   if(!skipClick)wordDrag.target.setPointerCapture(e.pointerId)
   skipClick=true
   lyricView.pull(wordDrag,e.clientY)
  }
  return
 }
 if(!dragShelf||!bookcase?.root.isConnected)return
 const d=dragShelf
 const delta=(d.x-e.clientX)/d.unit
 if(d.line||Math.abs(delta)>5||skipClick){
  if(!skipClick&&!d.line){
   d.i=bookcase.center
   d.origin=Array.from(bookcase.poses,([i,q])=>[i,q.x])
  }
  if(!skipClick)d.target.setPointerCapture(e.pointerId)
  skipClick=true
  const dt=e.timeStamp-d.t
  if(dt>0)d.speed=.42*d.speed+.58*clamp((d.last-e.clientX)/d.unit/dt,-3,3)
  d.t=e.timeStamp;d.last=e.clientX
  bookcase.drag(d.line?overTimeline(e.clientX):d.i+delta/78,d.origin,delta)
 }
})
function endGesture(e){
 if(wordDrag&&skipClick)lyricView.settle()
 if(playerDrag&&skipClick){
  playerDrag=null
  if(transitionPlayer.pose.x<.77)expand(false)
  else transitionPlayer.to(true)
 }
 if(dragShelf&&skipClick&&bookcase?.root.isConnected){
  const d=dragShelf
  const v=d.line||e.timeStamp-d.t>90?0:d.speed
  shelf(Math.round(bookcase.center+v*.36))
 }
 wordDrag=playerDrag=dragShelf=null
}
document.addEventListener('pointerup',endGesture)
document.addEventListener('pointercancel',endGesture)
window.addEventListener('blur',endGesture)
let hoverTimer
document.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||!expanded||e.buttons||!e.target.closest('#words'))return
 const pane=$('#words')
 pane.classList.add('pointing');clearTimeout(hoverTimer)
 hoverTimer=setTimeout(()=>pane.classList.remove('pointing'),1900)
})
document.addEventListener('wheel',e=>{
 let el=e.target
 if(el.closest('aside,.scroller,select'))return
 let d=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX
 if(!d)return
 const sign=Math.sign(d)
 if(el.closest('.louder,[data-act=volume],#compact'))return setVolume(prefs.vol-.04*sign)
 if(overlay||popup||mini||dragShelf||wordDrag)return
 if(e.timeStamp-wheelTime>170||wheelLastSign!==sign)wheelRest=0
 wheelLastSign=sign;wheelTime=e.timeStamp
 const step=Math.abs(d)*(e.deltaMode===1?22:e.deltaMode===2?100:1)
 wheelRest+=step
 if(wheelRest<52&&step<40)return
 const count=step>130?Math.min(3,Math.round(step/100)):1
 wheelRest=0
 if(expanded&&el.closest('#words'))preview((previewIndex<0?currentLyric:previewIndex)+sign*count)
 else if(!expanded&&$('#shelf'))shelf(chosen+sign*count)
},{passive:true})
