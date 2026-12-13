function spineWidth(t){
 return t.demo?[29,31,29,40,29,28,31,31,34,40,29,35][+t.id.slice(1)]:[29,31,34,37][(t.album.length+t.title.length)%4]
}
let bookcase
class AlbumShelf{
 constructor(root,albums,index){
  this.root=root;this.nodes=new Map()
  this.albums=albums;this.ruler=$('#timeline')
  this.base=new Float64Array(albums.length+1)
  this.widths=albums.map(({t},i)=>{
   const w=spineWidth(t);this.base[i+1]=this.base[i]+w+3;return w
  })
  this.poses=new Map([[index,{x:1,v:0}]])
  this.jog=0;this.target=index
  this.frame=0;this.last=0;this.previousMarker=NaN
  this.makeRuler();this.measure()
 }
 measure(){
  if(!this.root.isConnected)return
  this.radius=innerWidth/size()*.5+80
  this.draw()
 }
 makeRuler(){
  const n=this.albums.length,markers=[]
  let previous
  for(let i=0;i<n;i++){
   const txt=rulerText(this.albums[i])
   const x=i/Math.max(1,n-1)
   if(txt&&txt!==previous&&(!markers.length||x-markers.at(-1).x>.069)){
    markers.push({txt,x,i})
   }
   previous=txt
  }
  this.markers=markers
  this.ruler.innerHTML='<i></i>'.repeat(117)+'<b></b>'+markers.map(m=>`<span style="left:min(${m.x*100}%,100% - 9rem)">${esc(m.txt)}</span>`).join('')
  this.ticks=$$('i',this.ruler);this.arrow=$('b',this.ruler);this.names=$$('span',this.ruler)
  this.ruler.setAttribute('role','slider')
  this.ruler.setAttribute('aria-label','浏览专辑')
  this.ruler.setAttribute('aria-valuemin','1')
  this.ruler.setAttribute('aria-valuemax',n)
  this.ruler.tabIndex=0
 }
 moveRuler(index){
  const n=this.albums.length
  const unit=116/Math.max(1,n-1),lo=Math.floor(index)
  const next=n>117?unit*index:mixTo(Math.round(lo*unit),Math.round((lo+1)*unit),index-lo)
  const k=next/116,prev=this.previousMarker
  if(Math.abs(next-prev)<.0001)return
  this.previousMarker=next
  for(let i=0;i<117;i++){
   const d=Math.abs(i-next)
   if(d>14&&Math.abs(i-prev)>14)continue
   const a=Math.exp(-((d/4.2)**2))
   this.ticks[i].style.transform='scaleY('+(1+3.13*a).toFixed(3)+')'
   setAlpha(this.ticks[i],.16+a*.55)
  }
  this.arrow.style.left=(k*100)+'%'
  const a=this.markers.findLastIndex(m=>m.i<=index+.49)
  if(this.lastActive!==a){
   this.names[this.lastActive]?.classList.remove('active')
   this.names[a]?.classList.add('active');this.lastActive=a
  }
  if(this.current!==Math.round(index)){
   this.current=Math.round(index)
   this.ruler.setAttribute('aria-valuenow',this.current+1)
   this.ruler.setAttribute('aria-valuetext',this.albums[this.current].t.album)
  }
 }
 create(i){
  const t=this.albums[i].t,w=this.widths[i],r=document.createElement('div')
  r.className='record';r.dataset.idx=i;r.dataset.id=t.id
  const tone=c=>{
   const light=foreground(c)==='#151417'
   r.style.setProperty('--paper',c)
   r.style.setProperty('--ink',light?'#17161a':'#f9f7f4')
   r.style.setProperty('--veil',light?'#0000000d':'#ffffff24')
  }
  tone(colCache.get(t.cover)||color(t))
  r.style.setProperty('--w',w+'rem')
  r.innerHTML=`<div class="spine" title="${esc(t.album+' · '+t.albumArtist)}"><div><b>${esc(t.album)}</b> <small>${esc(t.albumArtist)}</small></div></div>
   <div class="face"><button class="albumName" data-act="album" title="${esc(t.album)}">${esc(t.album)}</button>
   <div class="albumMeta"><span>${esc(t.albumArtist==='未知歌手'?t.artist:t.albumArtist)}</span>${t.year||''}</div>
   <div class="albumActions">${btn('playAlbum','播放专辑','play')}${btn('albumMenu','专辑选项','more')}</div></div>
   <button class="cover" tabindex="-1" data-act="album" aria-label="查看专辑 ${esc(t.album)}" title="查看专辑"><span class="jacket">${art(t)}</span></button>`
  const [spine,face,cover]=r.children
  const node={r,spine,face,cover,x:NaN,p:NaN,enabled:null}
  this.nodes.set(i,node);this.root.append(r)
  if(!t.demo&&t.cover&&!colCache.has(t.cover))extractColor(t).then(c=>{if(c&&r.isConnected)tone(c)})
  return node
 }
 card(i,x,p){
  const node=this.nodes.get(i)||this.create(i)
  const {r,spine,face,cover}=node
  const active=i===chosen,enabled=active&&p>.8
  if(enabled!==node.enabled){
   node.enabled=enabled;face.inert=!enabled;cover.disabled=!enabled;cover.tabIndex=enabled?0:-1
   r.classList.toggle('ready',enabled)
  }
  if(node.active!==active){node.active=active;r.classList.toggle('open',active)}
  if(x!==node.x){r.style.transform=tx(x);node.x=x}
  if(p===node.p)return
  node.p=p
  const w=this.widths[i]
  // The image is never stretched. A sliding crop reveals the square as the
  // cover rises, while its trailing edge reserves room for the title and buttons.
  const width=mixTo(w,266,p),height=mixTo(324,347,p)
  const cropW=mixTo(w-7,241,p),left=(width-cropW)*.5
  const top=mixTo(324-(w-7)-3.5,13,1-(1-p)**3.25)
  const room=mixTo(3.5,93,ease(.155,.986,p))
  const cropH=height-top-room
  const full=Math.max(cropH,cropW)
  r.style.width=width.toFixed(3)+'rem'
  r.style.height=height.toFixed(3)+'rem'
  r.style.borderRadius=mixTo(4.3,12,p).toFixed(2)+'rem'
  cover.style.width=cropW.toFixed(3)+'rem';cover.style.height=cropH.toFixed(3)+'rem'
  cover.style.transform=tx(left,top)
  cover.firstElementChild.style.transform=tx((cropW-full)*.5,(cropH-full)*.5)+' scale('+(full/241).toFixed(6)+')'
  cover.style.borderRadius=mixTo(2.7,7,p).toFixed(2)+'rem'
  setAlpha(spine,1-ease(.08,.48,p))
  spine.style.height=Math.max(0,top-2.8).toFixed(2)+'rem'
  spine.style.transform=tx((width-w)*.5,-5*ease(0,.4,p))
  setAlpha(face,ease(.32,.79,p))
  face.style.transform=tx(0,93-room)
 }
 // Each album receives a share of the expanded width. The shares always sum
 // to one, so both neighbours slide with the jacket's edges, even mid-gesture.
 draw(){
  if(!this.root.isConnected)return
  let focus=0,index=0,total=0
  for(const [i,q] of this.poses){let m=Math.max(0,q.x);focus+=m*this.base[i];index+=m*i;total+=m}
  if(!total)return
  focus/=total;index/=total
  let x=-focus-137+this.jog
  const n=this.albums.length
  let low=0,high=n
  while(low<high){
   const m=(low+high)>>1
   if(this.base[m+1]+x+275< -this.radius)low=m+1
   else high=m
  }
  x+=this.base[low]
  for(const [i,q] of this.poses)if(i<low)x+=(274-this.widths[i])*Math.max(0,q.x)/total
  let i=low
  for(;i<n&&x<this.radius;i++){
   const p=Math.max(0,this.poses.get(i)?.x||0)/total
   this.card(i,x+4*p,p)
   x+=this.widths[i]+3+(274-this.widths[i])*p
  }
  for(const [idx,node] of this.nodes)if(idx<low||idx>=i){node.r.remove();this.nodes.delete(idx)}
  this.center=index
  this.moveRuler(index)
 }
 cancel(){
  cancelAnimationFrame(this.frame);this.frame=0
 }
 move(index,instant=false){
  this.target=index
  if(reduced()||instant||Math.abs(index-this.center)>15){
   const direction=Math.sign(index-this.center)
   this.cancel();this.poses.clear();this.poses.set(index,{x:1,v:0})
   this.jog=0;this.draw();this.root.classList.remove('moving')
   if(!instant&&!reduced()&&direction){
    this.entry?.cancel()
    this.entry=this.root.animate([{opacity:.47,transform:tx(direction*26)},{opacity:1,transform:'none'}],{duration:285,easing:'cubic-bezier(.2,.8,.19,1)'})
   }
   return
  }
  if(!this.poses.has(index))this.poses.set(index,{x:0,v:0})
  this.root.classList.add('moving')
  if(!this.frame){
   this.last=performance.now()-4
   this.frame=requestAnimationFrame(t=>this.tick(t))
  }
 }
 tick(t){
  this.frame=0
  if(!this.root.isConnected)return
  const dt=frameStep(t,this.last);this.last=t
  let busy=false
  const speed=Math.abs(this.target-this.center)>2?17.8:15.8
  for(const [i,q] of this.poses){
   if(spring(q,+(i===this.target),dt,speed))busy=true
   else if(i!==this.target)this.poses.delete(i)
  }
  this.jog*=Math.exp(-20*dt)
  if(Math.abs(this.jog)<.02)this.jog=0;else busy=true
  this.draw()
  if(busy)this.frame=requestAnimationFrame(t=>this.tick(t))
  else this.root.classList.remove('moving')
 }
 drag(x,origin,delta=0){
  this.cancel();this.entry?.cancel()
  const k=clamp(x,0,this.albums.length-1),f=Math.floor(k),d=k-f
  this.poses.clear();this.poses.set(f,{x:1-d,v:0})
  if(d>0)this.poses.set(f+1,{x:d,v:0})
  // Preserve a partially expanded layout when the user catches the shelf
  // in the middle of a multi-album jump and drags it the other way.
  if(origin&&Math.abs(delta)<66){
   const blend=ease(0,66,Math.abs(delta))
   for(const q of this.poses.values())q.x*=blend
   for(const [i,m] of origin)this.poses.set(i,{x:(this.poses.get(i)?.x||0)+m*(1-blend),v:0})
   this.jog=-clamp(delta*.42,-19,19)*(1-blend)
  }else this.jog=0
  this.jog+=(k-x)*14/(1+.48*Math.abs(k-x))
  this.target=k;this.root.classList.add('moving')
  this.draw()
 }
}
function shelf(index,first=false){
 const root=$('#shelf')
 if(!root||!albumList.length)return
 index=clamp(index,0,albumList.length-1)
 chosen=index;prefs.album=albumList[index].t.id;save()
 if(first||root!==bookcase?.root){
  bookcase?.cancel()
  bookcase=new AlbumShelf(root,albumList,index)
 }else bookcase.move(index)
}
