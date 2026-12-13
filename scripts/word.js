// Keep just the nearby lines alive. Heights are measured at rest, once,
// without measuring the scale of the inner text or reading layout per frame.
class LyricView{
 constructor(){
  this.nodes=new Map()
  this.frame=0;this.index=-1
 }
 reset(){
  cancelAnimationFrame(this.frame);this.frame=0
  this.nodes.clear();this.index=-1
  this.el=$('#verse')
  this.el.getAnimations().forEach(a=>a.cancel())
  this.el.replaceChildren()
  this.el.classList.remove('settling')
 }
 add(j){
  const {lines}=words[j]
  const line=document.createElement('button')
  line.className='line';line.dataset.line=j;line.tabIndex=-1
  const face=document.createElement('div');face.className='verseText'
  for(let k=0;k<lines.length&&k<3;k++){
   if(!lines[k]||k===1&&!prefs.translation||k===2&&!prefs.roman)continue
   const part=document.createElement(['strong','span','small'][k])
   part.textContent=lines[k]
   face.append(part)
  }
  line.append(face)
  if(j===this.index)line.classList.add('focus')
  const next=this.nodes.get(j+1)
  if(next)this.el.insertBefore(line,next.line);else this.el.append(line)
  this.nodes.set(j,{line,x:0,v:0,h:0,enter:true})
 }
 rows(i,snap){
  if(!words[i])return
  const delta=this.index<0?0:i-this.index, leap=Math.abs(delta)>3
  const instant=snap||!expanded||!lyricMode||mini||document.hidden||reduced()
  const prev=this.index
  const range=clamp(Math.ceil(5/prefs.textSize),5,8)
  const start=Math.max(0,i-range),stop=Math.min(i+range,words.length-1)
  this.index=i
  if(leap&&!instant){
   this.el.getAnimations().forEach(a=>a.cancel())
   this.el.animate([{opacity:.35,transform:tx(0,Math.sign(delta)*18)},{opacity:1,transform:'none'}],{duration:345,easing:'cubic-bezier(.18,.75,.18,1)'})
  }
  for(const [j,q] of this.nodes)if(j<start||j>stop){q.line.remove();this.nodes.delete(j)}
  for(let j=i;j>=start;j--)if(!this.nodes.has(j))this.add(j)
  for(let j=i+1;j<=stop;j++)if(!this.nodes.has(j))this.add(j)
  // Measure the unscaled layout height to keep a multi-line verse legible
  // at large type sizes. The ordinary one-line focal point stays fixed.
  const unit=size(),vh=this.el.parentElement.clientHeight||490*unit
  this.first=start;this.end=stop
  const measure=[...this.nodes.values()].filter(q=>!q.h||snap===true)
  for(const q of measure)q.line.style.removeProperty('--scale')
  for(const q of measure)q.h=q.line.getBoundingClientRect().height||74*unit
  const large=measure.filter(q=>q.h>vh*.665)
  for(const q of large)q.line.style.setProperty('--scale',Math.max(.65,prefs.textSize*Math.sqrt(vh*.58/q.h)))
  for(const q of large)q.h=q.line.getBoundingClientRect().height||q.h
  for(const q of measure)q.anchor=-clamp((q.h-90*unit*prefs.textSize)*.48,0,vh*.203)
  let top=this.nodes.get(i).anchor
  for(let j=i-1;j>=start;j--)top-=this.nodes.get(j).h
  const jump=leap||instant||prev<0,fast=previewIndex>=0||dragging
  const step=(words[i+1]?.time-words[i].time)/prefs.speed
  const boost=step>0?clamp(.85/step,1,2.1):1
  for(let j=start;j<=stop;j++){
   const q=this.nodes.get(j),line=q.line,dist=Math.abs(i-j)
   q.y=top
   if(jump||q.enter){
    q.x=top+(!jump?delta*q.h:0);q.v=0;q.enter=false
    this.place(q)
   }
   q.spring=fast?24:Math.max(13.5,16.4-clamp((j-i)*Math.sign(delta),-2,3)*1.08)*boost
   line.classList.toggle('focus',i===j)
   line.classList.toggle('adjacent',dist===1)
   line.classList.toggle('near',dist===2)
   line.classList.toggle('outer',dist>2)
   line.tabIndex=i===j?0:-1
   top+=q.h
  }
  if(jump){
   cancelAnimationFrame(this.frame);this.frame=0;this.el.classList.remove('settling');return
  }
  this.el.classList.add('settling')
  if(!this.frame){this.last=performance.now()-4;this.frame=requestAnimationFrame(t=>this.tick(t))}
 }
 place(q){
  const y=q.x.toFixed(3)
  if(q.placed!==y){q.line.style.transform='translate3d(0,'+y+'px,0)';q.placed=y}
 }
 pull(g,y){
  let i=this.index,center=this.nodes.get(i)
  if(!center)return
  if(g.last===undefined){
   g.last=g.y;g.bias=center.x-center.y
   clearTimeout(releaseWords)
   this.el.getAnimations().forEach(a=>a.cancel())
   cancelAnimationFrame(this.frame);this.frame=0
   $('#words').classList.add('browsing')
  }
  g.bias+=y-g.last;g.last=y
  const gap=j=>{
   const q=this.nodes.get(j),r=this.nodes.get(j+1)
   return q&&r?q.h+q.anchor-r.anchor:Infinity
  }
  while(i<this.end&&g.bias<-.5*gap(i)){g.bias+=gap(i);i++}
  while(i>this.first&&g.bias>.5*gap(i-1)){g.bias-=gap(i-1);i--}
  previewIndex=i
  if(this.index!==i)this.rows(i,'drag')
  const edge=(!i&&g.bias>0)||(i===words.length-1&&g.bias<0)
  const offset=edge?g.bias*.44/(1+Math.abs(g.bias)/(110*g.unit)):g.bias
  for(const q of this.nodes.values()){
   q.x=q.y+offset;q.v=0;this.place(q)
  }
 }
 settle(){
  if(previewIndex<0)return
  this.rows(previewIndex,false)
  clearTimeout(releaseWords);releaseWords=setTimeout(()=>releaseScroll(),3450)
 }
 tick(t){
  const dt=frameStep(t,this.last);this.last=t
  let busy=false
  for(const q of this.nodes.values()){
   if(q.y===q.x&&!q.v)continue
   if(expanded&&!mini&&!document.hidden)spring(q,q.y,dt,q.spring)
   else{q.x=q.y;q.v=0}
   if(Math.abs(q.y-q.x)<.06&&Math.abs(q.v)<1){q.x=q.y;q.v=0}
   else busy=true
  }
  // On rapid reversals bound the stagger to the padding between lines.
  for(let j=this.index+1;j<=this.end;j++){
   const prev=this.nodes.get(j-1),q=this.nodes.get(j)
   q.x=Math.max(q.x,prev.x+prev.h*.945)
  }
  for(let j=this.index-1;j>=this.first;j--){
   const next=this.nodes.get(j+1),q=this.nodes.get(j)
   q.x=Math.min(q.x,next.x-q.h*.945)
  }
  for(const q of this.nodes.values())this.place(q)
  if(busy)this.frame=requestAnimationFrame(t=>this.tick(t))
  else{this.frame=0;this.el.classList.remove('settling')}
 }
}
const lyricView=new LyricView()
let lyricRequest=0
function loadLyrics(t){
 const request=++lyricRequest
 wordDrag=null
 releaseScroll(false);words=[];currentLyric=-1
 if(!t)return paintWords()
 if(prefs.custom[t.id]){words=combineLyrics(prefs.custom[t.id]);paintWords()}
 else if(t.demo){words=sampleLyrics(t.id);paintWords()}
 else{
  lyricView.reset()
  desk.lyrics(t.id).then(result=>{
   if(request!==lyricRequest)return
   if(!result)return paintWords()
   words=combineLyrics(result.main,result.translation,result.romanization)
   paintWords()
  }).catch(()=>{if(request===lyricRequest)paintWords()})
 }
}
function paintWords(){
 releaseScroll(false)
 const verse=$('#verse')
 $('#words').style.setProperty('--scale',prefs.textSize)
 $('#words').classList.toggle('sharp',!prefs.blur)
 $('#words').classList.toggle('emptyLyrics',!words.length)
 $('#tools').classList.toggle('emptyTools',!words.length)
 $('[data-act=offset]').textContent=(prefs.offsets[prefs.id]||0)+' s'
 lyricView.reset()
 currentLyric=-1
 if(words.length)syncLyrics(sound.currentTime,true)
 else{
  verse.innerHTML=`<div class="noWords"><strong>${esc(now()?.title||'Mori')}</strong><span>${now()?.demo?'纯音乐 · 敬请欣赏':'暂无歌词'}</span>${now()?'<button data-act="attach" class="soft">'+icon('plus')+' 导入歌词</button>':''}</div>`
 }
 if(expanded&&!reduced())verse.animate([{opacity:0,transform:tx(0,10)},{opacity:1,transform:'none'}],{duration:430,easing:'cubic-bezier(.2,.8,.2,1)'})
}
function syncLyrics(t,snap=false){
 if(!words.length||(!expanded&&!snap)||(!snap&&mini))return
 if(previewIndex>=0){if(snap===true)lyricView.rows(previewIndex,true);return}
 const f=t+(prefs.offsets[prefs.id]||0)
 const ahead=playing()&&!dragging ? .15*prefs.speed:0
 let i=0,u=words.length
 if(words[0].time!==null){
  while(i<u){const c=(i+u)>>1;if(words[c].time<=f)i=c+1;else u=c}
  i=Math.max(0,i-1)
  const next=words[i+1]
  if(next&&ahead&&next.time-f<=Math.min(ahead,(next.time-words[i].time)*.29))i++
 }else i=clamp(Math.floor(f/(duration()||1)*words.length),0,words.length-1)
 if(i!==currentLyric||snap){currentLyric=i;lyricView.rows(i,snap)}
}
function releaseScroll(sync=true){
 clearTimeout(releaseWords);previewIndex=-1;$('#words').classList.remove('browsing')
 if(sync&&words.length){currentLyric=-1;syncLyrics(sound.currentTime)}
}
function preview(i){
 if(!words.length)return
 const index=clamp(i,0,words.length-1)
 if(index!==previewIndex){
  previewIndex=index;$('#words').classList.add('browsing')
  lyricView.rows(previewIndex,false)
 }
 clearTimeout(releaseWords);releaseWords=setTimeout(()=>releaseScroll(),3450)
}
