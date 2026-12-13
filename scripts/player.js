// One jacket moves between the track tile and the full player. The
// horizontal lyrics layout is independent and can change mid-flight.
class PlayerTransition{
 constructor(){
  this.pose={x:0,v:0};this.layout={x:0,v:0}
  this.frame=0;this.active=false;this.target=0
 }
 bind(){
  if(this.library)return
  this.library=$('#library');this.player=$('#expanded')
  this.words=$('#words');this.hero=$('#hero');this.tools=$('#tools')
  this.groups=[$('.meta'),$('#hero .trackSeek'),$('.timeRow'),$('.transport'),$('#hero .louder')]
  this.handle=$('#handle');this.modes=$('#viewModes')
 }
 prepare(){
  this.bind()
  if(this.active)return
  this.active=true
  document.body.classList.add('flying')
  const fly=this.fly=document.createElement('div')
  fly.className='flight'
  fly.setAttribute('aria-hidden','true')
  fly.innerHTML=art(now())
  document.body.append(fly)
  this.measure()
 }
 measure(){
  if(!this.library||!this.frame&&!this.active)return
  this.factor=size()
  this.width=innerWidth
  if(this.active){
   this.a=$('#bar .thumb').getBoundingClientRect()
   this.b=$('.heroArt').getBoundingClientRect()
   if(!this.a.width||!this.b.width){this.finish();return}
   this.fly.style.width=this.fly.style.height=this.b.width+'px'
  }
  this.paint()
 }
 paint(){
  const p=clamp(this.pose.x),f=clamp(this.layout.x),offset=f*27.45
  this.hero.style.transform=f?'translate3d('+offset+'vw,0,0)':'none'
  if(this.active){
   const {a,b,fly,factor:u}=this
   const lift=Math.sin(p*Math.PI)
   const w=mixTo(a.width,b.width,p)
   const x=mixTo(a.left,(.2255+offset*.01)*this.width-b.width*.5,p)
   const y=mixTo(a.top,b.top,p)-u*10*lift
   fly.style.transform=`translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0) scale(${(w/b.width).toFixed(6)})`
   fly.style.borderRadius=(u*mixTo(8,7.6,p)*b.width/w).toFixed(3)+'px'
   setAlpha(this.library,1-ease(.09,.90,p)*.86)
   setAlpha(this.player,ease(.015,.845,p))
   // Track the moving bottom of the jacket, including its lift, so a title
   // can never be occluded by the artwork during a reversal or a drag.
   const drop=Math.max(0,(y+w-b.bottom)/u)
   for(let i=0;i<this.groups.length;i++){
    const n=this.groups[i],a=ease(.31+i*.065,.976,p)
    setAlpha(n,a);n.style.transform=tx(0,drop+(1-a)*(7+i*2.1))
   }
   setAlpha(this.modes,ease(.52,.99,p))
   setAlpha(this.handle,ease(.52,.99,p)*.58)
  }
  const wIn=ease(.365,.986,p)*(1-f)
  setAlpha(this.words,wIn)
  this.words.style.transform=tx((1-wIn)*21,(1-wIn)*3)
  setAlpha(this.tools,ease(.52,.99,p)*(1-f))
 }
 schedule(){
  if(!this.frame){
   this.last=performance.now()-4
   this.frame=requestAnimationFrame(t=>this.tick(t))
  }
 }
 to(open){
  this.target=+open;this.dragged=false
  if(mini||reduced()||document.hidden||this.pose.x===this.target&&this.pose.v===0){
   this.finish();return
  }
  this.prepare();if(!this.active)return
  this.paint();this.schedule()
 }
 change(){
  this.bind()
  if(mini||reduced()||document.hidden){this.finish();return}
  document.body.classList.add('shifting')
  this.paint();this.schedule()
 }
 drag(p){
  this.prepare()
  if(!this.active)return
  this.dragged=true;this.pose.x=p;this.pose.v=0
  this.paint()
 }
 tick(t){
  this.frame=0
  if(document.hidden||mini||reduced()){this.finish();return}
  const dt=frameStep(t,this.last);this.last=t
  const busy=!this.dragged&&spring(this.pose,this.target,dt,this.target?13.6:15.8)
  const shift=spring(this.layout,+!lyricMode,dt,13.2)
  if(busy||shift){
   this.paint();this.frame=requestAnimationFrame(t=>this.tick(t))
  }else if(this.dragged)this.paint()
  else this.finish()
 }
 finish(){
  cancelAnimationFrame(this.frame);this.frame=0
  this.pose.x=this.target;this.pose.v=0;this.dragged=false
  this.layout.x=+!lyricMode;this.layout.v=0
  if(!this.library)return
  this.active=false
  this.fly?.remove();this.fly=null
  for(const el of [this.library,this.player,this.words,this.hero,...this.groups,this.handle,this.tools,this.modes]){
   el.style.removeProperty('opacity');el.style.removeProperty('transform')
  }
  document.body.classList.remove('flying','shifting')
 }
}
const transitionPlayer=new PlayerTransition()
function expand(on){
 if(mini)return
 if(!now()&&on)return act('add')
 if(expanded===on)return
 closeAside();closePopup()
 if(!on){releaseScroll(false);playerDrag=wordDrag=null}
 expanded=on
 document.body.classList.toggle('expanded',on)
 $('#expanded').inert=!on;$('#library').inert=on
 if(on)syncLyrics(sound.currentTime,!transitionPlayer.active)
 transitionPlayer.to(on)
}
function toggleWords(){
 lyricMode=!lyricMode
 $('#expanded').classList.toggle('noLyrics',!lyricMode)
 $('#words').inert=$('#tools').inert=!lyricMode
 if(lyricMode)syncLyrics(sound.currentTime,true)
 else releaseScroll(false)
 transitionPlayer.change()
}
