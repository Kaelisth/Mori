
import {icon,btn} from './icons.js'
import {demos,sampleLyrics} from './demo.js'
import {combineLyrics} from './lyrics.js'
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)]
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), desk=window.desktop
const mm=t=>Math.floor((t||0)/60)+':'+String(Math.floor((t||0)%60)).padStart(2,'0')
const size=()=>parseFloat(getComputedStyle(document.documentElement).fontSize)
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const defaults={id:'d2',album:'d1',pos:0,vol:.78,mute:false,loop:1,shuffle:false,speed:1,cross:2,liked:['d2'],history:[],playlists:[],offsets:{},sort:'added',tags:{},pins:[],reverse:false,showDemo:true,textSize:1,translation:true,roman:true,blur:true,artMotion:true,resume:true,queue:[],custom:{}}
let prefs
try{prefs={...defaults,...JSON.parse(localStorage.getItem('mori'))}}catch{prefs=defaults}
const [account,local]=await Promise.all([desk.account(),desk.init()])
if(account.removed)prefs.showDemo=false
if(!prefs.tags)prefs.tags={}
if(!prefs.sortEdition){if(prefs.sort==='date')prefs.sort='added';prefs.sortEdition=2}
const all=new Map([...(account.removed?[]:demos),...local].map(t=>[t.id,t]))
const track=id=>all.get(id),items=()=>[...all.values()].filter(t=>prefs.showDemo||!t.demo)
const ids=arr=>arr.map(t=>t.id)
const available=arr=>arr.map(track).filter(t=>t&&(prefs.showDemo||!t.demo))
const now=()=>track(prefs.id), playing=()=>!!now()&&!sound.paused&&!sound.ended
let tab='albums',mode='library',query='',folder=null,expanded=false,mini=false,full=false,overlay='',popup='',sf=[],albumList=[],chosen=0,currentLyric=-1,words=[],lyricMode=true
let notifyTimer,saveTimer
function notify(msg,dur=2300){
 $('#notice').textContent=msg
 $('#notice').classList.add('show');clearTimeout(notifyTimer)
 if(dur)notifyTimer=setTimeout(()=>$('#notice').classList.remove('show'),dur)
}
function save(instant=false){
 clearTimeout(saveTimer)
 const write=()=>{try{localStorage.setItem('mori',JSON.stringify(prefs))}catch{notify('本地存储已满，部分设置无法保存')}}
 if(instant)write();else saveTimer=setTimeout(write,300)
}
const swatches=['#bc888a','#b7c2cf','#dbbdac','#57647a','#e2d699','#6b8176','#ccd0a1','#cf9d7a','#d2bfdb','#8e739e','#8fb6b2','#8e859c','#435162']
function color(t){
 if(t?.color)return t.color
 let h=7
 for(let c of (t?.album||'Mori')) h=Math.imul(h,31)+c.charCodeAt(0)|0
 return swatches[Math.abs(h)%swatches.length]
}
function art(t,cls=''){
 let style='background-color:'+color(t)+';'
 if(t?.cover){
   style+='background-image:url("'+t.cover+'");'
   if(t.tile>=0)style+='background-size:303% 303%;background-position:'+(.25+49.75*(t.tile%3))+'% '+(.25+49.75*Math.floor(t.tile/3))+'%;'
 }
 return `<div class="art ${t?.id==='d10'?'amber':''} ${cls} ${t?.cover?'':'blank'}" style="${esc(style)}">${t?.cover?'':icon('note')}</div>`
}
const skip=()=>btn('prev','上一首 · Ctrl + ←')+btn('toggle','播放 / 暂停 · 空格','play')+btn('next','下一首 · Ctrl + →')
const lines=(ns)=>ns.map(n=>btn(...n)).join('')
const volumes=()=>`<button class="volume" data-act="mute" title="静音 · M">${icon('low')}</button>
<div class="vslide"><input type="range" min="0" max="100" data-range="vol" aria-label="音量"></div>${btn('loud','最大音量','sound')}`
const slide=()=>'<input type="range" data-range="seek" aria-label="播放进度" min="0" max="10000" step="1" value="0">'
function build(){
 $('nav').innerHTML=`<button data-act="home" class="brand" title="主页"><img src="./media/logo.png"></button>
 <div class="navIcons">${lines([['home','主页'],['discover','随机发现','compass'],['library','音乐库'],['search','搜索 · Ctrl + F']])}</div>
 <div class="navBottom">${btn('settings','设置 · Ctrl + ,')}<button data-act="profile" title="个人主页" id="profile" aria-label="个人主页"></button></div>`
 updateProfileButton()
 $('#window').innerHTML=lines([['mini','迷你播放器','mini','xonly'],['full','切换全屏 · F11','full','xonly'],['min','最小化'],['max','最大化 / 还原','max'],['close','关闭']])
 $('#bar').innerHTML=`<div class="tile info"><button data-act="expand" title="打开播放页" class="song"><span class="thumb"></span><span class="label"></span></button>${btn('like','我喜欢','heart')}</div>
 <div class="tile seek"><div class="fill"></div><span class="elapsed"></span><span class="remaining"></span>${slide()}</div>
 ${btn('shuffle','随机播放','shuffle','tile')}<div class="tile playgroup">${skip()}</div>
 ${btn('repeat','列表循环','repeat','tile')}${btn('volume','音量','sound','tile')}${btn('queue','播放队列','queue','tile')}`
 $('#hero').innerHTML=`<div class="heroArt"></div><div class="meta"><div class="label"></div>${btn('like','我喜欢','star')}${btn('currentMenu','更多','more')}</div>
 <div class="trackSeek">${slide()}</div><div class="timeRow"><span class="elapsed"></span><button data-act="details" class="quality"></button><span class="remaining"></span></div>
 <div class="transport">${btn('shuffle','随机播放')}${skip()}${btn('repeat','列表循环')}</div>
 <div class="louder">${volumes()}</div>`
 $('#tools').innerHTML=btn('copy','复制当前歌词','restore')+btn('find','查找歌词')+'<i></i>'+btn('plus','歌词提前 0.5 秒')+'<button data-act="offset" title="还原歌词时间">0 s</button>'+btn('minus','歌词延后 0.5 秒')+'<i></i>'+btn('lyricSettings','歌词设置','adjust')
 $('#viewModes').innerHTML=btn('lyrics','显示或隐藏歌词','quote')+btn('queue','播放队列','list')
 $('#compact').innerHTML=`<button data-act="mini" title="返回主窗口" class="thumb"></button><div class="label"></div><div class="tinyCtrl">${skip()}</div>${btn('mini','返回主窗口','restore')}${btn('close','关闭')}<div class="trackSeek">${slide()}</div>`
}
function tidy(){
 prefs.queue=ids(available(prefs.queue))
 if(!prefs.queue.length)prefs.queue=ids(items())
 if(!prefs.queue.includes(prefs.id)){prefs.id=prefs.queue[0];prefs.pos=0}
}
const audio=()=>Object.assign(new Audio(),{preload:'auto'})
let sound=audio(), fading=null,ramp=0,mix=1,originalTime=0,dragging=false,autofail=0
const duration=()=>Number.isFinite(sound.duration)?sound.duration:now()?.duration||0
function volume(){
 const v=prefs.mute?0:prefs.vol
 sound.volume=v*(fading?Math.sin(mix*Math.PI/2):1)
 if(fading)fading.volume=v*Math.cos(mix*Math.PI/2)
}
function clearMix(){
 clearTimeout(ramp);ramp=0
 if(fading){fading.pause();fading.removeAttribute('src');fading.load();fading=null}
 mix=1;volume()
}
function rampIn(seconds){
 // Audio must continue even if the compositor stops requesting frames.
 const t0=performance.now(),old=fading
 function tick(){
   if(!old||fading!==old)return
   mix=clamp((performance.now()-t0)/1000/Math.max(.02,seconds))
   if(mix>=1||old.ended){clearMix();return}
   volume()
   ramp=setTimeout(tick,16)
 }
 tick()
}
function failed(a){
 if(a!==sound||a.failed||!now())return
 a.failed=true
 scheduleMeter();updateControls()
 notify('无法播放「'+now().title+'」，请检查文件或音频格式')
 if(fading)clearMix()
 if(a.wanted&&++autofail<Math.min(4,prefs.queue.length))setTimeout(()=>{if(a===sound&&a.failed)advance(1)},1300)
}
async function start(){
 if(!now())return act('add')
 if(sound.failed)return openTrack(prefs.id,true)
 const a=sound;a.wanted=true
 try{await a.play()}catch(e){if(e.name!=='AbortError')failed(a)}
}
function pause(){
 sound.wanted=false;sound.pause();clearMix();updateControls();setTime()
 if(sound.readyState)prefs.pos=sound.currentTime
 save()
}
function toggle(){if(playing())pause();else start()}
function openTrack(id,play=true,at=0,fade){
 sound.credit?.()
 if(fade===undefined)fade=play&&id!==prefs.id&&prefs.cross ? .32:0
 // Carry the audible side through fast skips. A new decoder may still
 // be buffering, in which case replacing the old source would leave a gap.
 if(fading&&fade>0&&play&&mix<.45&&!fading.paused&&!fading.ended){
  clearTimeout(ramp);ramp=0
  const pending=sound
  sound=fading;fading=null;mix=1;volume()
  pending.pause();pending.removeAttribute('src');pending.load()
 }else clearMix()
 let old=sound
 sound=audio()
 const a=sound
 if(fade>0&&!old.paused&&play){fading=old;mix=0}
 else{old.pause();old.removeAttribute('src');old.load()}
 prefs.id=id;prefs.pos=at;dragging=false
 const t=now()
 if(t){
   watchListening(a,id)
   a.addEventListener('loadedmetadata',()=>{
    if(a!==sound)return
    if(at>0&&at<duration())a.currentTime=at
    t.duration=duration();setTime();updateMediaPosition()
   })
   a.addEventListener('playing',()=>{
    if(a!==sound)return
    autofail=0
    if(fading&&!ramp)rampIn(fade)
    if(prefs.history[0]!==id)prefs.history=[id,...prefs.history.filter(x=>x!==id)].slice(0,200)
    scheduleMeter()
    updateControls();save()
   })
   a.addEventListener('pause',()=>{if(a===sound){scheduleMeter();updateControls()}})
   a.addEventListener('seeked',()=>{if(a===sound)updateMediaPosition()})
   a.addEventListener('error',()=>{if(a===sound&&a.wanted)failed(a);else a.failed=true})
   a.addEventListener('ended',()=>{if(a===sound)advance(1,true)})
   a.addEventListener('timeupdate',()=>{
    if(a!==sound||!playing())return
    prefs.pos=a.currentTime
    if(fading&&fading.ended&&ramp)clearMix()
    if(!dragging&&!fading&&prefs.cross&&prefs.loop!==2&&prefs.queue.length>1&&duration()>prefs.cross*prefs.speed*2&&duration()-a.currentTime<prefs.cross*prefs.speed&&canAdvance())advance(1,true,(duration()-a.currentTime)/prefs.speed)
   })
   a.src=t.src;a.playbackRate=prefs.speed;volume()
   if(play)start()
   if(navigator.mediaSession)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:t.album})
 }else if(navigator.mediaSession){
   navigator.mediaSession.metadata=null
   try{navigator.mediaSession.setPositionState()}catch{}
 }
 updateTrack();save()
}
function playSet(arr,id){
 const newIds=ids(arr)
 if(!newIds.length)return
 prefs.queue=newIds; openTrack(newIds.includes(id)?id:newIds[0])
}
const shuffleHistory={queue:null,current:null,played:[],forward:[],bag:[]}
function randomTrack(queue,dir){
 const s=shuffleHistory
 if(s.queue!==queue||s.current!==prefs.id){
  s.queue=queue;s.played=[];s.forward=[];s.bag=[];s.current=prefs.id
 }
 if(dir<0&&s.played.length){
  s.forward.push(s.current)
  return s.current=s.played.pop()
 }
 s.played.push(s.current)
 if(s.played.length>400)s.played.shift()
 if(s.forward.length)return s.current=s.forward.pop()
 if(!s.bag.length){
  const a=queue.filter(k=>k!==s.current)
  for(let i=a.length-1;i>0;i--){
   const k=Math.floor(Math.random()*(i+1)),v=a[i];a[i]=a[k];a[k]=v
  }
  s.bag=a
 }
 return s.current=s.bag.pop()
}
function canAdvance(){return prefs.loop!==0||prefs.shuffle||prefs.queue.indexOf(prefs.id)<prefs.queue.length-1}
function advance(dir,auto=false,fade=0){
 const q=prefs.queue
 if(!q.length)return act('add')
 if(auto&&prefs.loop===2){sound.currentTime=0;return start()}
 if(auto&&!canAdvance()){sound.currentTime=0;prefs.pos=0;pause();save();return}
 const next=prefs.shuffle&&q.length>1?randomTrack(q,dir):q[(q.indexOf(prefs.id)+dir+q.length)%q.length]
 openTrack(next,true,0,fade||(!auto&&prefs.cross ? .32:0))
}
function seek(to){
 if(!now()||!sound.readyState)return
 releaseScroll(false)
 clearMix()
 sound.credit?.()
 prefs.pos=sound.currentTime=clamp(to,0,duration())
 setTime();save()
}
function setVolume(v){prefs.vol=clamp(v);prefs.mute=false;volume();updateVolumeUI();save()}
function like(id=prefs.id){
 if(!id)return
 prefs.liked=prefs.liked.includes(id)?prefs.liked.filter(x=>x!==id):[id,...prefs.liked]
 updateControls();save()
 if(folder?.key==='likes')openFolder('likes')
 else if(mode==='home'&&!folder)render()
}
let timeCache
function setTime(){
 if(!timeCache)timeCache={elapsed:$$('.elapsed'),total:$$('.remaining'),inputs:$$('[data-range="seek"]'),fill:$('.fill')}
 const t=dragging?originalTime:sound.currentTime||0,len=duration(),f=len?clamp(t/len):0
 const a=mm(t),b=mm(len)
 if(a!==timeCache.a||b!==timeCache.b){
   timeCache.a=a;timeCache.b=b
   for(const n of timeCache.elapsed)n.textContent=a
   for(const n of timeCache.total)n.textContent=b
   for(const n of timeCache.inputs)n.ariaValueText=a+' / '+b
 }
 const step=Math.round(f*10000)
 if(timeCache.step!==step||dragging){
  timeCache.step=step
  for(const n of timeCache.inputs){
   if(!dragging)n.value=step
   n.style.setProperty('--p',f*100+'%')
  }
  timeCache.fill.style.transform='scaleX('+f+')'
 }
 syncLyrics(t)
}
let meterFrame=0
function loopFrame(){
 meterFrame=0
 if(!playing()||document.hidden)return
 setTime()
 meterFrame=requestAnimationFrame(loopFrame)
}
function scheduleMeter(){
 if(document.hidden||!playing()){
   cancelAnimationFrame(meterFrame);meterFrame=0
 }else if(!meterFrame)meterFrame=requestAnimationFrame(loopFrame)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  flushLedger()
  if(transitionPlayer.active||transitionPlayer.frame)transitionPlayer.finish()
  if(sound.readyState)prefs.pos=sound.currentTime
  save(true)
 }else{
  setTime()
  if(expanded)syncLyrics(sound.currentTime,true)
 }
 scheduleMeter()
})
function updateMediaPosition(){
 const len=duration()
 if(!navigator.mediaSession||!now()||!len)return
 try{navigator.mediaSession.setPositionState({duration:len,position:clamp(sound.currentTime,0,len),playbackRate:prefs.speed})}catch{}
}
function swapIcon(el,name){
 if(!el.firstElementChild?.classList.contains('i-'+name))el.innerHTML=icon(name)
}
function updateVolumeUI(){
 const silent=prefs.mute||!prefs.vol
 for(const n of $$('[data-range=vol]')){
  n.value=(prefs.mute?0:prefs.vol)*100;n.style.setProperty('--p',n.value+'%');n.title=n.value+'%'
 }
 const tile=$('[data-act=volume]')
 tile.style.setProperty('--volume',(prefs.mute?0:prefs.vol)*100+'%')
 swapIcon(tile,silent?'mute':'sound')
 for(const n of $$('[data-act=mute]')){
  swapIcon(n,silent?'mute':'low')
  n.title=n.ariaLabel=(silent?'取消静音':'静音')+' · M'
 }
}
function updateControls(){
 const p=playing()
 document.body.classList.toggle('playing',p)
 for(const n of $$('[data-act=toggle]')){
  swapIcon(n,p?'pause':'play')
  n.title=n.ariaLabel=(p?'暂停':'播放')+' · 空格'
 }
 for(const n of $$('[data-act=repeat]')){
  n.classList.toggle('active',!!prefs.loop)
  swapIcon(n,prefs.loop===2?'one':'repeat')
  n.title=n.ariaLabel=['顺序播放','列表循环','单曲循环'][prefs.loop]
 }
 for(const n of $$('[data-act=shuffle]')){n.classList.toggle('active',prefs.shuffle);n.setAttribute('aria-pressed',String(prefs.shuffle))}
 for(const n of $$('[data-act=like]')){
  const liked=prefs.liked.includes(n.closest('[data-id]')?.dataset.id||prefs.id)
  n.classList.toggle('liked',liked);n.title=n.ariaLabel=liked?'取消喜欢':'我喜欢';n.setAttribute('aria-pressed',String(liked))
 }
 updateVolumeUI()
 for(const n of $$('.row[data-id]'))n.classList.toggle('current',n.dataset.id===prefs.id)
 if(navigator.mediaSession)navigator.mediaSession.playbackState=p?'playing':now()?'paused':'none'
 updateMediaPosition()
}
function updateTrack(){
 const t=now()
 scheduleMeter()
 for(const el of $$('.label')){
  el.innerHTML=`<strong>${esc(t?.title||'添加音乐')}</strong><small>${esc(t?.artist||'导入文件或文件夹')}</small>`
 }
 for(const n of $$('.thumb,.heroArt,.flight')){
  let prev=n.firstElementChild
  if(n.children.length>1){
   const top=n.lastElementChild
   if(parseFloat(getComputedStyle(top).opacity)>.5)prev=top
   for(const c of [...n.children])if(c!==prev)c.remove()
   for(const a of prev.getAnimations())a.cancel()
  }
  n.insertAdjacentHTML('afterbegin',art(t))
  if(prev){
   if(reduced()||document.hidden||!n.offsetWidth||getComputedStyle(n).visibility==='hidden')prev.remove()
   else{prev.animate([{opacity:1},{opacity:0}],{duration:420,fill:'forwards'}).onfinish=()=>prev.remove()}
  }
 }
 $('.quality').innerHTML=t?`<span>≋</span> ${t.lossless?'Lossless':esc(t.format)}`:''
 document.title=t?t.title+' - '+t.artist+' · Mori':'Mori 音乐'
 updateControls();changeBackdrop(t);loadLyrics(t);setTime()
 if(overlay==='queue')openQueue(false)
 if(overlay==='find')closeAside()
}
