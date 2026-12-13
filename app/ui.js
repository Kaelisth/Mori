// A critically damped step keeps both position and velocity continuous on reversal.
// The analytic solution covers variable refresh rates and long frames without overshoot.
function spring(q, target, dt, speed=16){
 const d=q.x-target, k=q.v+d*speed, a=Math.exp(-speed*dt)
 q.x=target+(d+k*dt)*a
 q.v=(q.v-k*speed*dt)*a
 if(Math.abs(q.x-target)<.00042&&Math.abs(q.v)<.007){q.x=target;q.v=0;return false}
 return true
}
function ease(a,b,x){
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
const mixTo=(a,b,t)=>a+(b-a)*t
const tx=(x,y=0)=>'translate3d('+x.toFixed(3)+'rem,'+y.toFixed(3)+'rem,0)'
const setAlpha=(e,x)=>{e.style.opacity=x.toFixed(3)}
const frameStep=(t,last)=>Math.min(.08,Math.max(.001,(t-last)/1000))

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
// The listening clock uses the real media delta divided by the current playback rate.
// Processing a seek discards the jump. Only the incoming track owns the clock in a fade.
const book=account.totals
const pendingSongs=new Set(),pendingDays=new Set()
const historyOf=id=>book.songs[id]||{ms:0,plays:0,last:0}
const genresOf=t=>prefs.tags?.[t.id]||t.genres?.filter(Boolean).length&&t.genres||['未标注']
const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function listenDay(ms,when,demo){
 if(ms<=0)return
 const date=new Date(when),day=localDay(date),key=demo?'demo':'own'
 const total=book.days[day]||={demo:0,own:0}
 total[key]+=ms
 pendingDays.add(day)
}
function credit(a,id,delta,s){
 if(delta<=0||!track(id))return
 const end=Date.now(),midnight=new Date(end).setHours(0,0,0,0)
 const prev=Math.max(0,midnight-end+delta),demo=!!track(id).demo
 if(prev)listenDay(prev,midnight-1,demo)
 listenDay(delta-prev,end,demo)
 const v=book.songs[id]||={ms:0,plays:0,last:0}
 v.last=end;v.ms+=delta;s.heard+=delta
 if(!s.counted&&s.heard>=Math.min(30000,(a.duration||100)*500)){
  v.plays++;s.counted=true
 }
 pendingSongs.add(id)
}
function flushLedger(end=false){
 if(!pendingSongs.size&&!pendingDays.size)return
 const patch={songs:{},days:{}}
 for(const id of pendingSongs)if(book.songs[id])patch.songs[id]=book.songs[id]
 for(const day of pendingDays)if(book.days[day])patch.days[day]=book.days[day]
 desk.progress(patch,end);pendingSongs.clear();pendingDays.clear()
}
function watchListening(a,id){
 const s={at:0,position:0,rate:1,running:false,heard:0,counted:false}
 function read(run,skip=false){
  if(a!==sound)return
  const tick=performance.now(),pos=a.currentTime
  const elapsed=Math.max(0,tick-s.at)
  const delta=Math.round((pos-s.position)*1000/s.rate)
  if(!skip&&s.running&&delta>0&&delta<=elapsed+325){
   credit(a,id,Math.min(delta,Math.round(elapsed)+22),s)
  }
  s.position=pos;s.at=tick;s.rate=a.playbackRate||1;s.running=run
 }
 a.credit=()=>read(false)
 a.addEventListener('playing',()=>read(true))
 a.addEventListener('timeupdate',()=>read(s.running&&!a.paused&&!a.seeking,a.seeking))
 a.addEventListener('ratechange',()=>read(s.running))
 a.addEventListener('seeking',()=>read(false,true))
 a.addEventListener('seeked',()=>read(!a.paused&&!a.ended,true))
 for(const e of ['pause','waiting','error','emptied'])a.addEventListener(e,()=>read(false))
 a.addEventListener('pause',()=>{if(a===sound)flushLedger()})
 a.addEventListener('ended',()=>{read(false);s.heard=0;s.counted=false})
}
setInterval(()=>flushLedger(),6000)
desk.listen('save-error',msg=>notify(msg))
function playLength(ms,compact=false){
 if(ms>0&&ms<1000)return '不足 1 秒'
 const t=Math.max(0,Math.floor(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60
 if(compact)return h?h+' 小时 '+m+' 分':m?m+' 分 '+s+' 秒':s+' 秒'
 if(h)return h+' 小时 '+m+' 分钟'
 if(m)return m+' 分 '+s+' 秒'
 return s+' 秒'
}
function rankGroup(g){
 let plays=0,ms=0,last=0,added=0
 for(const t of g){
  const v=historyOf(t.id)
  plays+=v.plays;ms+=v.ms;last=Math.max(last,v.last);added=Math.max(added,t.addedAt||0)
 }
 return {plays,ms,last,added}
}
function frequentCompare(a,b){return b.plays-a.plays||b.ms-a.ms||b.last-a.last}
function albumCompare(a,b){
 if(prefs.sort==='name')return compare(a.t.album,b.t.album)
 if(prefs.sort==='date')return b.t.year-a.t.year
 if(prefs.sort==='frequent')return frequentCompare(a.rank,b.rank)||b.rank.added-a.rank.added
 return b.rank.added-a.rank.added
}
function rulerText(entry){
 const {t,rank}=entry
 if(prefs.sort==='name')return Array.from(t.album)[0]?.toUpperCase()
 if(prefs.sort==='date'||prefs.sort==='added'&&t.demo)return t.year||''
 if(prefs.sort==='frequent')return rank.plays?rank.plays+' 次':rank.ms?'试听过':'未听'
 if(!rank.added||rank.added<1000000000000)return '更早'
 const date=new Date(rank.added),today=new Date(),yesterday=new Date()
 yesterday.setDate(yesterday.getDate()-1)
 if(localDay(date)===localDay(today))return '今天'
 if(localDay(date)===localDay(yesterday))return '昨天'
 return date.getFullYear()===today.getFullYear()?date.getMonth()+1+' 月':date.getFullYear()
}
let purging=false
const isSample=id=>typeof id==='string'&&/^d\d+$/.test(id)
function forgetSamplePrefs(){
 prefs.showDemo=false
 for(const k of ['queue','liked','history'])prefs[k]=prefs[k].filter(id=>!isSample(id))
 for(const l of prefs.playlists)l.ids=l.ids.filter(id=>!isSample(id))
 for(const obj of [prefs.custom,prefs.offsets,prefs.tags])if(obj)for(const id of Object.keys(obj))if(isSample(id))delete obj[id]
 if(isSample(prefs.album))prefs.album=items()[0]?.id
 const names=new Set(items().map(t=>t.artist))
 prefs.pins=prefs.pins.filter(n=>names.has(n))
 shuffleHistory.queue=null
}
async function discardSamples(){
 if(purging||account.removed)return
 purging=true
 try{
  flushLedger()
  await desk.removeSamples()
  const affected=isSample(prefs.id)
  account.removed=true
  if(affected)pause()
  else if(fading)clearMix()
  for(const d of demos){all.delete(d.id);delete book.songs[d.id];pendingSongs.delete(d.id)}
  for(const [day,stats] of Object.entries(book.days)){
   stats.demo=0
   if(!stats.own)delete book.days[day]
  }
  forgetSamplePrefs();tidy()
  sf=[];listTarget=[];contextId=''
  if(affected||!now())openTrack(prefs.id,false)
  closeAside();closePopup()
  if(!now()||affected)expand(false)
  folder=null
  if(mode==='profile')render()
  else{mode='library';tab='albums';render(true)}
  save(true);notify('已删除全部示例音乐')
 }catch(e){console.error(e);notify('无法保存删除状态，请检查本地存储权限')}
 finally{purging=false}
}
const tones=['#dd677c','#a88dd6','#729bd0','#6bb8a5','#d9ac68','#a6a7b0']
const toneNames=['珊瑚','丁香','晴空','薄荷','琥珀','银灰']
let me=account.profile,spanDays=7,disposeEditor=null,lastProfile={}
// Avatars are normalized locally. The source path and camera metadata are never stored.
function avatarImage(src=me.avatar){
 return src?`<img class="portraitImage" src="${esc(src)}" alt="">`:art(demos[1],'originalPortrait')
}
const personalStatus=()=>me.status||'随心听'
function updateProfileButton(){
 const el=$('#profile')
 if(!el)return
 document.body.style.setProperty('--personal',tones[me.accent])
 el.innerHTML=avatarImage()+'<b>'+icon('note')+'</b>'
 el.title=el.ariaLabel=me.name+' · '+personalStatus()+' · 个人主页'
}
function listeningReport(){
 let total=0,days=0
 const artists=new Map(),tags=new Map(),songs=[]
 for(const d of Object.values(book.days)){
  const ms=d.own+(prefs.showDemo?d.demo:0)
  if(ms>0){total+=ms;days++}
 }
 for(const [id,v] of Object.entries(book.songs)){
  const t=track(id)
  if(!t||t.demo&&!prefs.showDemo||v.ms<1)continue
  const entry={t,...v}
  songs.push(entry)
  const add=(map,key,ms)=>{
   const k=key.toLowerCase()
   const value=map.get(k)||{t,name:key,ms:0}
   value.ms+=ms
   if(!value.t.cover&&t.cover)value.t=t
   map.set(k,value)
  }
  add(artists,t.artist,v.ms)
  const kinds=genresOf(t)
  for(const g of kinds)add(tags,g,v.ms/kinds.length)
 }
 for(const name of prefs.pins){
  if(artists.has(name.toLowerCase()))continue
  const t=items().find(t=>t.artist===name)
  if(t)artists.set(name.toLowerCase(),{t,name,ms:0})
 }
 const sorted=m=>Array.from(m.values()).sort((a,b)=>(m===artists?(+prefs.pins.includes(b.name))-(+prefs.pins.includes(a.name)):0)||b.ms-a.ms)
 return {songs:songs.sort((a,b)=>b.ms-a.ms||b.last-a.last),artists:sorted(artists),styles:sorted(tags),total,days}
}
function series(){
 const today=new Date(),result=[]
 for(let i=1-spanDays;i<=0;i++){
  const date=new Date(today.getFullYear(),today.getMonth(),today.getDate()+i,12)
  const key=localDay(date),v=book.days[key]
  const ms=v?v.own+(prefs.showDemo?v.demo:0):0
  result.push({day:key,ms,short:i===0?'今天':(date.getMonth()+1)+'.'+String(date.getDate()).padStart(2,'0')})
 }
 return result
}
function contentFor(selector,key,markup){
 if(lastProfile[selector]===key)return
 const el=$(selector);el.innerHTML=markup;lastProfile[selector]=key
}
function setText(selector,s){
 const el=$(selector);if(el&&el.textContent!==String(s))el.textContent=s
}
function plotDays(){
 const days=series(),data=days.map(d=>d.ms)
 const hi=Math.max(0,...data)/1000
 const limit=([10,20,30,60,120,300,600,900,1200,1800,2700,3600,5400,7200,10800,14400,21600,28800,43200,86400].find(t=>t>=hi)||Math.ceil(hi))*1000
 const axis=t=>t>=3600000?Number((t/3600000).toFixed(1))+' 时':t>=60000?Number((t/60000).toFixed(1))+' 分':Math.ceil(t/1000)+' 秒'
 const key=days[0].day+'-'+spanDays
 const plot=$('#mePlot')
 plot.classList.toggle('month',spanDays===30)
 for(const el of $$('[data-span]'))el.classList.toggle('active',+el.dataset.span===spanDays)
 if(plot.dataset.key!==key){
  plot.dataset.key=key
  plot.innerHTML=`<div class="gridLines"><i></i><i></i><i></i><span id="axisMax"></span><span id="axisHalf"></span><span>0</span></div>
  <div class="bars">${days.map((d,i)=>`<button class="barItem ${i===days.length-1?'today':''}" data-day="${i}"><span><i></i></span><small>${spanDays===7||i%6===0||i===29?d.short:''}</small></button>`).join('')}</div>`
  for(const item of $$('.barItem',plot)){
   item.onmouseenter=item.onfocus=()=>setText('#dayValue',item.dataset.caption)
   item.onmouseleave=item.onblur=()=>setText('#dayValue',plot.dataset.default)
   item.onclick=()=>setText('#dayValue',item.dataset.caption)
  }
 }
 setText('#axisMax',axis(limit));setText('#axisHalf',axis(limit/2))
 plot.dataset.default='共 '+playLength(data.reduce((a,b)=>a+b,0),true)
 let message=plot.dataset.default
 for(const [i,b] of $$('.barItem',plot).entries()){
  const v=days[i]
  b.dataset.caption=v.short+' · '+playLength(v.ms,true)
  b.ariaLabel=v.day+' '+playLength(v.ms)
  if(b.matches(':hover,:focus-visible'))message=b.dataset.caption
  const h=v.ms>0?Math.max(.022,v.ms/limit):0
  const bar=$('i',b)
  bar.style.setProperty('--fraction',h.toFixed(5))
  if(!bar.dataset.ready){
   bar.dataset.ready='set'
   if(!reduced())bar.animate([{transform:'scaleY(0)'},{transform:'scaleY('+h+')'}],{duration:480,delay:i*11,easing:'cubic-bezier(.2,.8,.19,1)',fill:'backwards'})
  }
 }
 setText('#dayValue',message)
}
function updateReport(){
 if(mode!=='profile'||folder||!$('#personalPage'))return
 const r=listeningReport()
 setText('#spent',playLength(r.total));setText('#playedCount',r.songs.length.toLocaleString());setText('#dayCount',r.days)
 plotDays()
 const top=r.songs.slice(0,4)
 const artists=r.artists.slice(0,5)
 const listKey=a=>a.map(v=>v.t.id).join('|')
 contentFor('#topMusic',listKey(top),top.length?top.map(({t},i)=>`<button class="topTrack" data-id="${t.id}" data-act="track">
  <span class="rank">${String(i+1).padStart(2,'0')}</span>${art(t)}<span class="topTrackName"><strong>${esc(t.title)}</strong><small>${esc(t.artist)}</small></span><small class="clock"></small>${icon('play')}</button>`).join(''):
  `<div class="noReport">${icon('disc')}<span>播放音乐后，这里会显示常听的歌曲</span><button data-act="library">去音乐库 ${icon('next')}</button></div>`)
 $('#showRanking').hidden=!top.length
 for(const [i,v] of top.entries()){
  const n=$('#topMusic').children[i]
  const val=playLength(v.ms,true)
  if($('.clock',n).textContent!==val)$('.clock',n).textContent=val
  n.classList.toggle('now',v.t.id===prefs.id)
  n.title=v.t.title+' · '+val
 }
 contentFor('#topArtists',listKey(artists),artists.length?artists.map(({t,name})=>`<button class="topArtist ${prefs.pins.includes(name)?'pinned':''}" data-id="${t.id}" data-act="artist">
   ${art(t)}<strong>${esc(name)}</strong><small></small></button>`).join(''):'<span class="noReport sub">收藏的歌手和常听的歌手会显示在这里</span>')
 for(const [i,v] of artists.entries()){
  const n=$('#topArtists').children[i],s=v.ms?playLength(v.ms,true):'已收藏'
  if($('small',n).textContent!==s)$('small',n).textContent=s
  n.title=v.name+' · '+s
 }
 let groups=r.styles.slice(0,4)
 if(r.styles.length>4)groups[3]={name:'其他',ms:r.styles.slice(3).reduce((a,b)=>a+b.ms,0)}
 const sum=groups.reduce((a,c)=>a+c.ms,0)
 contentFor('#musicTags',JSON.stringify(groups.map(g=>g.name)),groups.length?`<div id="styleStripe">${groups.map((g,i)=>`<i class="tint${i}"></i>`).join('')}</div>
 <div class="styleNames">${groups.map((g,i)=>`<button class="styleName tint${i}" data-act="genre" data-genre="${esc(g.name)}" data-rest="${!g.t}"><i></i><span>${esc(g.name)}</span><small></small></button>`).join('')}</div>`:
 '<span class="noReport sub">根据播放时长和歌曲的风格标签统计</span>')
 let accumulated=0,pct=0
 for(const [i,g] of groups.entries()){
  const n=$('.styleNames').children[i]
  const ratio=g.ms/sum
  accumulated+=ratio
  const percent=Math.round(accumulated*100)-pct;pct+=percent
  $('#styleStripe').children[i].style.width=ratio*100+'%'
  const txt=percent+'%'
  if($('small',n).textContent!==txt)$('small',n).textContent=txt
  n.title=g.name+' · '+playLength(g.ms,true)
 }
}
function drawProfile(header,main){
 lastProfile={}
 header.innerHTML=`<div class="titlebar">${btn('library','返回音乐库','back')}<h2>个人主页</h2><button class="editProfile" data-act="editProfile">${icon('edit')} 编辑资料</button></div>`
 main.innerHTML=`<div id="personalPage">
  <div class="identity">
   <button class="portrait" title="更换头像" data-act="avatar">${avatarImage()}<i>${icon('camera')}</i></button>
   <div class="personText">
    <div><h2>${esc(me.name)}</h2><button class="statusWord" data-act="editProfile"><i></i>${esc(personalStatus())}</button></div>
    <button class="bio" data-act="editProfile" title="${esc(me.signature)}">${esc(me.signature||'添加个性签名')}</button>
   </div>
   <div class="meNumbers"><div><strong id="spent"></strong><small>累计听歌</small></div><div><strong id="playedCount"></strong><small>听过的歌曲</small></div><div><strong id="dayCount"></strong><small>听歌天数</small></div></div>
  </div>
  <div class="meSections">
   <div class="plotGroup">
    <div class="heading"><h3>听歌时长</h3><span id="dayValue"></span><div class="period"><button data-act="period" data-span="7">近 7 天</button><button data-act="period" data-span="30">近 30 天</button></div></div>
    <div id="mePlot"></div>
   </div>
   <div class="musicGroup">
    <div class="heading"><h3>常听歌曲</h3><button id="showRanking" data-act="ranking">查看全部 ${icon('back')}</button></div>
    <div id="topMusic"></div>
   </div>
   <div class="artistGroup"><div class="heading"><h3 title="优先显示收藏歌手，其余按累计播放时长排序">喜爱歌手</h3><button data-act="artistList">全部歌手 ${icon('back')}</button></div><div id="topArtists"></div></div>
   <div class="styleGroup"><div class="heading"><h3>音乐风格</h3></div><div id="musicTags"></div></div>
  </div>
 </div>`
 updateReport()
}
setInterval(()=>{
 if(mode==='profile'&&!folder&&!expanded&&!mini&&!document.hidden)updateReport()
},1000)
function editor(choose=false){
 pane('editProfile','编辑资料',`<form id="personalEdit">
  <div class="photoEdit">
   <button type="button" class="portrait" id="photoChoose" title="更换头像">${avatarImage()}<i>${icon('camera')}</i></button>
   <canvas id="photoCrop" width="448" height="448" hidden title="拖动调整取景"></canvas>
   <div class="photoOptions"><button class="soft" type="button" id="browsePic">${icon('camera')} 更换头像</button>
    <button type="button" id="resetPic" ${me.avatar?'':'hidden'}>恢复默认</button><small id="cropTip" hidden>拖动调整取景</small></div>
  </div>
  <input type="file" hidden id="localPic" accept="image/png,image/jpeg,image/webp,image/bmp">
  <input hidden type="range" aria-label="头像缩放" id="scalePic" min="100" max="350" step="1" value="100">
  <label>昵称<input name="name" required maxlength="24" value="${esc(me.name)}" placeholder="你的昵称"></label>
  <label>自定义状态<input name="status" maxlength="18" value="${esc(me.status)}" placeholder="随心听"></label>
  <div id="tones">${tones.map((tone,j)=>`<button type="button" title="${toneNames[j]}" aria-label="${toneNames[j]}" data-tone="${j}" style="--c:${tone}"></button>`).join('')}</div>
  <label>个性签名<textarea name="signature" rows="2" maxlength="88" placeholder="写点什么吧">${esc(me.signature)}</textarea></label>
  <div class="savePersonal"><small>资料仅保存在此电脑</small><button class="soft" type="submit">保存资料</button></div>
 </form>`)
 const form=$('#personalEdit'),file=$('#localPic'),chooseBtn=$('#photoChoose'),view=$('#photoCrop'),zoom=$('#scalePic'),reset=$('#resetPic'),tip=$('#cropTip')
 let photo=me.avatar,bitmap=null,left=0,top=0,accent=me.accent,gesture,version=0
 const paint=()=>{
  if(!bitmap)return
  const side=view.width,k=Number(zoom.value)/100*side/Math.min(bitmap.width,bitmap.height)
  const w=bitmap.width*k,h=bitmap.height*k
  left=clamp(left,(side-w)/2,(w-side)/2)
  top=clamp(top,(side-h)/2,(h-side)/2)
  const ctx=view.getContext('2d')
  ctx.clearRect(0,0,side,side)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(bitmap,(side-w)/2+left,(side-h)/2+top,w,h)
 }
 disposeEditor=()=>{version++;bitmap?.close();bitmap=null}
 const applyAccent=n=>{
  accent=n
  for(const el of $$('[data-tone]',form))el.setAttribute('aria-pressed',String(+el.dataset.tone===n))
 }
 applyAccent(accent)
 for(const el of $$('[data-tone]',form))el.onclick=()=>applyAccent(+el.dataset.tone)
 chooseBtn.onclick=$('#browsePic').onclick=()=>file.click()
 reset.onclick=()=>{
  version++;bitmap?.close();bitmap=null;photo=''
  chooseBtn.innerHTML=avatarImage('')+'<i>'+icon('camera')+'</i>'
  chooseBtn.hidden=false;zoom.hidden=view.hidden=reset.hidden=tip.hidden=true
 }
 file.onchange=async()=>{
  const src=file.files?.[0];file.value=''
  if(!src)return
  if(src.size>24*1024*1024)return notify('请选择小于 24 MB 的头像图片')
  if(!/\.(png|jpe?g|bmp|webp)$/i.test(src.name))return notify('请选择 PNG、JPG、BMP 或 WebP 图片')
  const request=++version
  try{
   const img=await createImageBitmap(src)
   if(version!==request||!form.isConnected){img.close();return}
   if(img.width*img.height>55000000){img.close();return notify('图片尺寸过大，请选择较小的图片')}
   bitmap?.close();bitmap=img
   view.hidden=zoom.hidden=reset.hidden=tip.hidden=false;chooseBtn.hidden=true
   zoom.value='100';left=top=0;paint()
  }catch{notify('无法读取这张图片')}
 }
 zoom.oninput=paint
 view.onpointerdown=e=>{
  if(e.button||!e.isPrimary)return
  gesture={x:e.clientX,y:e.clientY,left,top,k:view.width/view.getBoundingClientRect().width}
  view.setPointerCapture(e.pointerId)
 }
 view.onpointermove=e=>{
  if(!gesture||!e.isPrimary)return
  left=gesture.left+(e.clientX-gesture.x)*gesture.k
  top=gesture.top+(e.clientY-gesture.y)*gesture.k;paint()
 }
 view.onpointerup=view.onpointercancel=view.onlostpointercapture=()=>gesture=null
 form.onsubmit=async e=>{
  e.preventDefault()
  const values=Object.fromEntries(new FormData(form));values.name=values.name.trim()
  if(!values.name)return notify('请输入昵称')
  const saveButton=$('[type=submit]',form)
  if(saveButton.disabled)return
  saveButton.disabled=true
  try{
   if(bitmap)photo=view.toDataURL('image/webp',.94)
   me=await desk.personal({...values,accent,avatar:photo})
   updateProfileButton()
   if(mode==='profile'&&!folder)drawProfile($('header'),$('main'))
   if(overlay==='editProfile')closeAside()
   notify('个人资料已保存')
  }catch{notify('资料保存失败，请检查本地存储权限')}
  finally{saveButton.disabled=false}
 }
 if(choose)file.click()
}
const tabs={songs:'歌曲',albums:'专辑',lists:'歌单',artists:'艺人'}
const compare=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'}).compare
function grouped(arr,by){
 let map=new Map()
 for(const t of arr){const k=by(t);if(!map.has(k))map.set(k,[]);map.get(k).push(t)}
 return [...map.values()]
}
const byAlbum=t=>t.album+'\u0001'+t.albumArtist
function sortTracks(a,b){
 if(prefs.sort==='name')return compare(a.title,b.title)
 if(prefs.sort==='date')return b.year-a.year
 if(prefs.sort==='frequent')return frequentCompare(historyOf(a.id),historyOf(b.id))||(b.addedAt||0)-(a.addedAt||0)
 return (b.addedAt||0)-(a.addedAt||0)
}
function render(animate=false){
 bookcase?.cancel();bookcase=null
 const arr=items()
 const albums=grouped(arr,byAlbum)
 const artists=grouped(arr,t=>t.artist).sort((a,b)=>+prefs.pins.includes(b[0].artist)-prefs.pins.includes(a[0].artist)||compare(a[0].artist,b[0].artist))
 albumList=albums.map(g=>{
  g.sort((a,b)=>a.no-b.no||compare(a.title,b.title))
  return {t:g.find(t=>t.cover)||g[0],g,rank:rankGroup(g)}
 }).sort(albumCompare)
 if(prefs.reverse)albumList.reverse()
 const likes=available(prefs.liked),recent=available(prefs.history)
 let counts={albums:albums.length,artists:artists.length,lists:prefs.playlists.length+2,songs:arr.length}
 $$('nav [data-act]').forEach(n=>n.classList.toggle('selected',n.dataset.act===mode&&!n.classList.contains('brand')))
 const hd=$('header'),main=$('main')
 const names={name:'标题 A-Z',frequent:'常听音乐',added:'最近添加'}
 const sortUI=`<div id="sort">${Object.keys(names).map(k=>`<button data-sort="${k}" aria-pressed="${prefs.sort===k}" class="${prefs.sort===k?'checked':''}">${names[k]}${prefs.sort===k&&prefs.reverse?' ↑':''}</button>`).join('')}${btn('view',prefs.sort==='date'?'当前按发行时间排序 · 显示与导入':'显示与导入','sliders',prefs.sort==='date'?'extraOrder':'')}</div>`
 if(folder){
  hd.innerHTML=`<div class="titlebar">${btn('back','返回')}<h2>${esc(folder.name)}</h2><small>${folder.arr.length} 首</small>${folder.key.startsWith('a:')?btn('pinArtist',prefs.pins.includes(folder.name)?'取消收藏歌手':'收藏歌手','star',prefs.pins.includes(folder.name)?'pinnedStar':'') :''}${btn('playAll','播放全部','play','pill')}${folder.key.startsWith('p:')?btn('editList','编辑歌单','more'):''}</div>`
  showRows(folder.arr)
 }else if(mode==='profile'){
  drawProfile(hd,main)
 }else if(mode==='home'){
  hd.innerHTML='<h2>主页</h2>'+btn('add','导入本地音乐','plus','pill')
  main.innerHTML=`<div class="scroller"><h3>最近播放</h3><div class="cards">${(recent.length?recent:arr).slice(0,5).map(t=>card('track',t.id,t,t.title,t.artist)).join('')}</div><h3>我喜欢的音乐</h3><div class="homeLikes"></div></div>`
  showRows(likes,$('.homeLikes'))
 }else if(mode==='search'){
  hd.innerHTML=`<div class="searchbox">${icon('search')}<input id="search" placeholder="搜索歌曲、专辑或艺人" value="${esc(query)}" autocomplete="off">${btn('clearSearch','清空搜索','close')}</div>`
  $('#search').oninput=e=>{query=e.target.value;searchRows()}
  searchRows()
 }else{
  hd.innerHTML=`<div class="tabs">${Object.keys(tabs).map(k=>`<button data-tab="${k}" class="${k===tab?'current':''}">${tabs[k]} <sup>${counts[k].toLocaleString()}</sup></button>`).join('')}</div>${['songs','albums'].includes(tab)?sortUI:tab==='lists'?btn('newList','新建歌单','plus','pill'):btn('add','导入本地音乐','plus','pill')}`
  if(!arr.length&&tab!=='lists')empty(main)
  else if(tab==='albums'){
   main.innerHTML='<div id="shelf"></div><div id="timeline" title="拖动定位专辑"></div>'
   chosen=clamp(albumList.findIndex(x=>x.g.some(t=>t.id===prefs.album)),0,albumList.length-1)
   shelf(chosen,true)
  }else if(tab==='songs'){
   const a=arr.sort(sortTracks);if(prefs.reverse)a.reverse();showRows(a)
  }else if(tab==='lists'){
   const lists=[['likes','我喜欢的音乐',likes],['recent','最近播放',recent],...prefs.playlists.map(l=>['p:'+l.id,l.name,available(l.ids)])]
   main.innerHTML=`<div class="scroller cards">${lists.map(([key,name,ar])=>card('folder',key,ar[0],name,ar.length+' 首歌曲')).join('')}</div>`
  }else{
   main.innerHTML=`<div class="scroller cards artists">${artists.map(g=>card('artist',g[0].id,g[0],g[0].artist,(prefs.pins.includes(g[0].artist)?'已收藏 · ':'')+g.length+' 首歌曲')).join('')}</div>`
  }
 }
 if(animate&&!reduced())main.animate([{opacity:.15,transform:'translateY(6rem)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.16,1,.3,1)'})
 updateControls()
}
function openFolder(k){
 let ar,name
 if(k==='likes'){ar=available(prefs.liked);name='我喜欢的音乐'}
 else if(k==='recent'){ar=available(prefs.history);name='最近播放'}
 else if(k==='ranking'){ar=listeningReport().songs.map(v=>v.t);name='常听歌曲'}
 else if(k.startsWith('g:')){
  const style=k.slice(2)
  const list=style==='*'?listeningReport().styles.slice(3).map(v=>v.name.toLowerCase()):[style.toLowerCase()]
  ar=items().filter(t=>genresOf(t).some(v=>list.includes(v.toLowerCase()))).sort((a,b)=>historyOf(b.id).ms-historyOf(a.id).ms)
  name=style==='*'?'其他风格':style
 }
 else if(k.startsWith('p:')){const list=prefs.playlists.find(l=>l.id===k.slice(2));if(!list)return;ar=available(list.ids);name=list.name}
 else if(k.startsWith('a:')){const t=track(k.slice(2));ar=items().filter(x=>x.artist===t.artist);name=t.artist}
 else{const t=track(k);ar=items().filter(x=>byAlbum(x)===byAlbum(t)).sort((a,b)=>a.no-b.no||compare(a.title,b.title));name=t.album}
 folder={arr:ar,name,key:k};render(true)
}
function empty(el,txt='拖入音乐文件或文件夹'){
 el.innerHTML=`<div class="empty">${icon('note')}<p>${txt}</p><button data-act="add" class="soft">${icon('plus')} 添加音乐</button></div>`
}
function card(action,id,t,title,sub){
 return `<button class="card" data-act="${action}" data-id="${id}">${art(t)}<strong>${esc(title)}</strong><small>${esc(sub)}</small></button>`
}
function searchRows(){
 const q=query.toLowerCase().trim().split(/\s+/)
 showRows(items().filter(t=>q.every(w=>(t.title+' '+t.artist+' '+t.album).toLowerCase().includes(w))))
}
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

function foreground(c){
 let [r,g,b]=c.slice(1).match(/../g).map(n=>parseInt(n,16))
 return r*.299+g*.587+b*.114>165?'#151417':'#fff'
}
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

const colCache=new Map()
async function extractColor(t){
 if(!t?.cover||t.demo)return color(t)
 if(colCache.has(t.cover))return colCache.get(t.cover)
 const img=new Image();img.src=t.cover
 try{
  await img.decode()
  let c=document.createElement('canvas');c.width=c.height=16
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,16,16)
  const px=ctx.getImageData(0,0,16,16).data,rgb=[0,0,0];let tot=0
  for(let i=0;i<px.length;i+=4){
   let s=px.subarray(i,i+3),weight=1+(Math.max(...s)-Math.min(...s))*.04
   for(let j=0;j<3;j++)rgb[j]+=s[j]*weight
   tot+=weight
  }
  const col='#'+rgb.map(v=>Math.round(clamp(40+v/tot*.76,0,255)).toString(16).padStart(2,'0')).join('')
  colCache.set(t.cover,col);return col
 }catch{return color(t)}
}
let releaseWords,previewIndex=-1,backgroundKey=0
// Downsample before blurring, then keep only a handful of small colour fields.
// Even on a large display switching songs no longer filters multi-megapixel layers.
const fieldCache=new Map()
async function smallField(t){
 if(!t?.cover)return ''
 const key=t.cover+'|'+(t.tile??-1)
 if(fieldCache.has(key))return fieldCache.get(key)
 try{
  const src=new Image();src.src=t.cover
  await src.decode()
  const size=76,canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.imageSmoothingQuality='high'
  ctx.fillStyle=color(t);ctx.fillRect(0,0,size,size)
  const slice=t.tile>=0
  const width=src.naturalWidth/(slice?3:1),height=src.naturalHeight/(slice?3:1)
  const x=slice?width*(t.tile%3):0,y=slice?height*Math.floor(t.tile/3):0
  ctx.filter='saturate(122%) blur(6.2px)'
  ctx.drawImage(src,x,y,width,height,-8,-8,size+16,size+16)
  const result=canvas.toDataURL()
  if(fieldCache.size>=20)fieldCache.delete(fieldCache.keys().next().value)
  fieldCache.set(key,result);return result
 }catch{return ''}
}
function changeBackdrop(t){
 const panel=$('#backdrop'),key=++backgroundKey
 let old=panel.lastElementChild
 const el=document.createElement('div'),moon=t?.id==='d2'
 el.className='wash '+(moon?'moon':'')
 el.style.setProperty('--tone',color(t))
 if(old){
  const before=old.previousElementSibling
  if(before&&old.dissolve&&old.dissolve.currentTime<390){
   old.dissolve.cancel();old.remove();old=before
  }
  for(const prior of Array.from(panel.children))if(prior!==old)prior.remove()
  old.dissolve?.cancel()
 }
 panel.append(el)
 if(old){
  if(expanded&&!mini&&!reduced()&&!document.hidden){
   el.dissolve=el.animate([{opacity:0},{opacity:1}],{duration:720,easing:'ease-in-out'})
   el.dissolve.onfinish=()=>{old.remove();el.dissolve=null}
  }else old.remove()
 }
 document.body.classList.toggle('still',!prefs.artMotion)
 if(!moon){
  if(t?.cover)smallField(t).then(src=>{
   if(key!==backgroundKey||!src)return
   const field=document.createElement('div')
   field.className='colourField';field.style.backgroundImage='url("'+src+'")';el.append(field)
   if(expanded&&!reduced()&&!mini)field.animate([{opacity:0},{opacity:1}],{duration:310,easing:'ease-out'})
  })
  extractColor(t).then(c=>{if(key===backgroundKey)el.style.setProperty('--tone',c)})
 }
}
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

function repaintWords(){
 paintWords();save()
}
function setOffset(delta){
 prefs.offsets[prefs.id]=delta?clamp((prefs.offsets[prefs.id]||0)+delta,-60,60):0
 $('[data-act=offset]').textContent=prefs.offsets[prefs.id]+' s'
 syncLyrics(sound.currentTime);save()
}
async function attach(content,id=prefs.id){
 if(!id||!track(id))return notify('请先选择一首歌曲')
 let s=content===undefined?await desk.attach():content
 if(s===undefined)return
 if(!s||!combineLyrics(s).length)return notify('歌词文件为空或无法读取')
 prefs.custom[id]=s;save();closeAside()
 if(id===prefs.id)loadLyrics(now())
 notify('已导入歌词')
}
let contextId='',listTarget='',rememberPane=''
function closePopup(){
 popup='';$('#popover').className=''
}
function pop(type,el,body,extra=''){
 const p=$('#popover')
 if(type===popup&&el.dataset.act==='volume')return closePopup()
 popup=type;p.innerHTML=body;p.className='shown '+extra
 const r=el.getBoundingClientRect(),gap=7*size(),h=p.offsetHeight,w=p.offsetWidth
 p.style.left=clamp(r.left+r.width/2-w/2,gap,innerWidth-w-gap)+'px'
 p.style.top=clamp(r.bottom+h+gap>innerHeight?r.top-gap-h:r.bottom+gap,gap,innerHeight-h-gap)+'px'
 updateControls()
}
const option=(a,title,ic,cl='')=>`<button class="option ${cl}" data-act="${a}">${icon(ic)}<span>${esc(title)}</span></button>`
function menu(el,id,type='song'){
 const t=track(id)
 if(!t)return
 contextId=id
 pop(type,el,[
  option('playNext','下一首播放','next'),option('enqueue','添加到播放队列','queue'),
  option('toList','添加到歌单','addlist'),
  type==='album'?option('showAlbum','查看专辑','album'):option('showAlbum','打开所在专辑','album'),
  folder?.key.startsWith('p:')&&type==='song'?option('fromList','从歌单移除','minus'):'',
  t.demo?'':option('locate','打开文件位置','folder'),option('info','歌曲信息','info'),
  t.demo?'':option('forget','从音乐库移除','trash','danger')
 ].join(''))
}
function pane(name,title,content){
 if(overlay==='editProfile'){disposeEditor?.();disposeEditor=null}
 closePopup();overlay=name;const aside=$('aside')
 aside.innerHTML=`<div class="paneTitle"><h2>${esc(title)}</h2>${btn('dismiss','收起','close')}</div><div class="inside">${content}</div>`
 aside.inert=false;document.body.classList.add('panel')
}
function closeAside(){
 if(overlay==='editProfile'){disposeEditor?.();disposeEditor=null}
 overlay='';document.body.classList.remove('panel');$('aside').inert=true
}
function openQueue(toggle=true){
 if(toggle&&overlay==='queue')return closeAside()
 pane('queue','播放队列',`<div class="qhead"><small>共 ${prefs.queue.length} 首</small><button data-act="resetQ">还原为全部歌曲</button></div><div id="queueRows"></div>`)
 showRows(available(prefs.queue),$('#queueRows'),true)
}
function info(t){
 if(!t)return
 contextId=t.id
 const v=historyOf(t.id)
 pane('details','歌曲信息',`<div class="detail">${art(t)}<h3>${esc(t.title)}</h3><p>${esc(t.artist)}</p></div>${[['专辑',t.album],['发行年份',t.year||'未知'],['音乐风格',genresOf(t).join(' · ')],['音质',t.quality],['时长',mm(t.duration)],['听歌时长',playLength(v.ms)],['播放次数',v.plays],['来源',t.path||'Mori 原创器乐试听 · 示意元数据']].map(([k,v])=>`<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}${option('tagStyle','编辑音乐风格','edit')}`)
}
function tagEditor(t){
 if(!t)return
 pane('tags','音乐风格',`<form class="tagEditor"><label>${esc(t.title)}<input name="genre" maxlength="160" value="${esc((prefs.tags[t.id]||t.genres||[]).join('、'))}" placeholder="流行、爵士、轻音乐…"></label>
 <small>用顿号分隔多种风格，留空恢复原始标签。改动仅保存在本地音乐库。</small><button type="submit" class="soft">保存</button></form>`)
 const f=$('.tagEditor');$('input',f).focus()
 f.onsubmit=e=>{
  e.preventDefault()
  const tags=[...new Set(f.elements.genre.value.split(/[,，、;；]/).map(x=>x.trim()).filter(Boolean))].slice(0,8)
  if(tags.length)prefs.tags[t.id]=tags
  else delete prefs.tags[t.id]
  save(true);info(t);updateReport()
 }
}
const removeOption=()=>account.removed?'':option('removeDemos','删除全部示例音乐','trash','danger')
function check(k,title){return `<button class="set" data-pref="${k}">${title}<i class="switch ${prefs[k]?'on':''}"></i></button>`}
function pick(k,title,arr,unit){return `<label class="set">${title}<select data-pick="${k}">${arr.map(v=>`<option value="${v}" ${prefs[k]===v?'selected':''}>${v+unit}</option>`).join('')}</select></label>`}
function settings(){
 pane('settings','设置',`<h4>音乐库</h4>${option('files','添加音乐文件','note')+option('dir','添加文件夹','folder')+(account.removed?'':check('showDemo','显示内置试听专辑'))+removeOption()}
 <h4>播放</h4>${pick('cross','自动切歌淡入淡出',[0,1,2,3,4,5,6,8],' 秒')+pick('speed','播放速度',[.5,.75,1,1.25,1.5,1.75,2],' ×')+check('resume','记住播放进度')+check('artMotion','播放背景缓慢流动')}
 <h4>其他</h4>${option('lyricSettings','歌词显示','quote')+option('keys','快捷键','keyboard')+option('about','关于 Mori','info')}`)
}
function lyricSettings(){
 pane('lyricSettings','歌词设置',pick('textSize','文字大小',[.8,.9,1,1.1,1.2,1.35],' ×')+check('translation','显示翻译')+check('roman','显示罗马音')+check('blur','模糊非当前行')+option('attach','导入本地歌词','plus')+(prefs.custom[prefs.id]?option('detach','还原自动匹配歌词','restore'):'')+option('settings','更多设置','settings'))
}
function chooseList(){
 pane('toList','添加到歌单',option('createFor','新建歌单','plus')+prefs.playlists.map(l=>`<button class="option" data-list="${l.id}">${icon('list')}<span>${esc(l.name)}</span></button>`).join(''))
}
function listEditor(create,add){
 pane('listEditor',create?'新建歌单':'编辑歌单',`<form id="edit"><input maxlength="48" required id="name" placeholder="歌单名称" value="${esc(create?'':folder.name)}"><button class="soft">${create?'创建':'保存'}</button></form>${create?'':option('deleteList','删除歌单','trash','danger')}`)
 $('#name').focus()
 $('#edit').onsubmit=e=>{
  e.preventDefault()
  const name=$('#name').value.trim()
  if(!name)return
  if(!create){
   prefs.playlists.find(l=>l.id===folder.key.slice(2)).name=name;folder.name=name
  }else prefs.playlists.unshift({name,id:crypto.randomUUID(),ids:add?[...listTarget]:[]})
  save();closeAside();if(!expanded)render(true);notify(create?'歌单已创建':'已保存')
 }
}
function refreshLibrary(){
 tidy();folder=null
 if(now()?.id!==lastId||!now())openTrack(prefs.id,false)
 render()
}
let lastId=prefs.id
function modes(newMode,newTab){
 mode=newMode;folder=null
 if(newTab)tab=newTab
 closeAside();expand(false);render(true)
 if(mode==='search'){$('#search').focus();$('#search').select()}
}
async function act(key,el,id){
 const t=track(id),q=prefs.queue,ctx=track(contextId),kind=popup
 const target=ctx&&(kind==='album'?items().filter(s=>byAlbum(s)===byAlbum(ctx)).sort((a,b)=>a.no-b.no):[ctx])
 if(!['volume'].includes(key))closePopup()
 switch(key){
 case 'min':case 'max':case 'close':case 'full':case 'mini':
  if(key==='mini')closeAside()
  desk.window(key);break
 case 'home':case 'search':case 'profile':modes(key);break
 case 'avatar':editor(true);break
 case 'artistList':modes('library','artists');break
 case 'pinArtist':{
  if(!folder?.key.startsWith('a:'))return
  const name=folder.name,had=prefs.pins.includes(name)
  prefs.pins=had?prefs.pins.filter(x=>x!==name):[name,...prefs.pins]
  el.classList.toggle('pinnedStar',!had)
  el.title=el.ariaLabel=had?'收藏歌手':'取消收藏歌手'
  save(true);notify(had?'已取消收藏':'已收藏「'+name+'」')
  break
 }
 case 'editProfile':editor();break
 case 'period':spanDays=+el.dataset.span;plotDays();break
 case 'ranking':openFolder('ranking');break
 case 'genre':openFolder('g:'+(el.dataset.rest==='true'?'*':el.dataset.genre));break
 case 'tagStyle':tagEditor(ctx);break
 case 'removeDemos':await discardSamples();break
 case 'byDate':prefs.reverse=prefs.sort==='date'?!prefs.reverse:false;prefs.sort='date';save();render(true);break
 case 'library':modes('library','albums');break
 case 'discover':{
  let a=items()
  if(!a.length)return act('add')
  const pick=a.filter(t=>t!==now());playSet(a,pick[Math.floor(Math.random()*pick.length)]?.id);expand(true);break
 }
 case 'back':folder=null;render(true);break
 case 'folder':openFolder(id);break
 case 'artist':openFolder('a:'+id);break
 case 'album':openFolder(id);break
 case 'showAlbum':closeAside();expand(false);mode='library';tab='albums';prefs.album=contextId;openFolder(contextId);break
 case 'expand':expand(true);break
 case 'collapse':expand(false);break
 case 'lyrics':if(overlay)closeAside();else toggleWords();break
 case 'toggle':toggle();break
 case 'prev':case 'next':advance(key==='prev'?-1:1);break
 case 'playAll':if(folder.arr.length===1&&track(folder.key))playSet(items(),folder.arr[0].id);else playSet(folder.arr);break
 case 'playAlbum':{
  const album=albumList[chosen]
  if(album.g.length===1)playSet(albumList.flatMap(x=>x.g),album.g[0].id)
  else playSet(album.g)
  break
 }
 case 'track':playSet(items(),id);break
 case 'row':if(sf.length===1&&!folder?.key.startsWith('p:'))playSet(items(),id);else playSet(sf,id);break
 case 'queued':openTrack(id);break
 case 'queue':openQueue();break
 case 'dequeue':{
  const old=playing(),idx=q.indexOf(id)
  if(q.length===1)return notify('播放队列至少保留一首歌曲')
  prefs.queue=q.filter(x=>x!==id)
  if(id===prefs.id)openTrack(prefs.queue[idx%prefs.queue.length],old)
  else openQueue(false)
  save();break
 }
 case 'resetQ':prefs.queue=ids(items());openQueue(false);save();break
 case 'repeat':prefs.loop=(prefs.loop+1)%3;updateControls();notify($('[data-act=repeat]').title,1200);save();break
 case 'shuffle':shuffleHistory.queue=null;prefs.shuffle=!prefs.shuffle;notify(prefs.shuffle?'已开启随机播放':'已关闭随机播放',1200);updateControls();save();break
 case 'like':like(id);break
 case 'volume':pop('volume',el,`<div class="louder">${volumes()}</div>`,'volPop');break
 case 'loud':setVolume(1);break
 case 'mute':if(!prefs.vol)setVolume(.5);else{prefs.mute=!prefs.mute;volume();updateControls();save()}break
 case 'add':case 'view':
  if(mini)desk.window('mini')
  if(!el||key==='add')pane('add','导入音乐',option('files','添加音乐文件','note')+option('dir','添加文件夹','folder')+'<p>也可将文件或文件夹拖入播放器。<br>同名 LRC 歌词会自动匹配。</p>')
  else pop('view',el,option('files','添加音乐文件','note')+option('dir','添加文件夹','folder')+option('byDate',prefs.sort==='date'?'发行时间 '+(prefs.reverse?'↑':'↓'):'发行时间','time')+option('reverse','反转排序','sliders')+option('settings','设置','settings')+removeOption())
  break
 case 'reverse':prefs.reverse=!prefs.reverse;save();render(true);break
 case 'files':case 'dir':closeAside();desk.choose(key==='dir');break
 case 'dismiss':closeAside();break
 case 'settings':settings();break
 case 'keys':pane('keys','快捷键',Object.entries({'播放或暂停':'Space','上一首 / 下一首':'Ctrl + ← / →','快退 / 快进 5 秒':'← / →','浏览专辑':'← / → 或滚轮','调节音量':'↑ / ↓','静音':'M','我喜欢':'L','打开或收起播放页':'Enter','播放队列':'Q','全屏':'F11','搜索':'Ctrl + F','添加音乐文件':'Ctrl + O','导入文件夹':'Ctrl + Shift + O','设置':'Ctrl + ,','返回':'Esc'}).map(([k,v])=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')+option('settings','返回设置','back'));break
 case 'about':pane('about','关于 Mori','<div class="detail"><img src="./media/logo.png"><h3>Mori 音乐</h3><p>1.1.0</p></div><p>本地音乐播放器。音乐文件保留在原位置，头像、资料库、听歌记录和播放偏好仅保存在此电脑。</p><p>听歌时间按真实播放进度统计，拖动进度条不会增加时长。每遍听满 30 秒或一首短歌的一半计为一次。常听音乐按播放次数、累计时长排序。</p><p>内置的 12 首原创器乐用于试听。专辑封面、名称、艺人、年份及同步文字用于演示界面，未收录参考图中的商业录音。可在菜单中一键删除全部示例音乐。</p>'+option('settings','返回设置','back'));break
 case 'lyricSettings':lyricSettings();break
 case 'plus':setOffset(.5);break
 case 'minus':setOffset(-.5);break
 case 'offset':setOffset(0);break
 case 'attach':attach();break
 case 'detach':delete prefs.custom[prefs.id];save();loadLyrics(now());closeAside();break
 case 'copy':{
  let current=words[previewIndex>=0?previewIndex:currentLyric]
  if(current){try{const ok=await desk.copyLine(current.lines.filter(Boolean).join('\n'));notify(ok?'歌词已复制':'未能复制歌词')}catch{notify('未能访问剪贴板')}}
  break
 }
 case 'find':{
  pane('find','查找歌词','<input id="wordQ" placeholder="输入歌词片段"><div id="matches"></div>')
  const input=$('#wordQ')
  input.oninput=()=>$('#matches').innerHTML=words.map((w,i)=>w.lines.join(' ').toLowerCase().includes(input.value.trim().toLowerCase())?`<button class="option" data-line="${i}"><small>${w.time===null?'':mm(w.time)}</small><span>${esc(w.lines[0])}</span></button>`:'').join('')||'<p>没有匹配的歌词</p>'
  input.oninput();input.focus();break
 }
 case 'details':info(now());break
 case 'info':info(ctx);break
 case 'albumMenu':menu(el,id,'album');break
 case 'currentMenu':if(now())menu(el,prefs.id);break
 case 'rowMenu':menu(el,id);break
 case 'enqueue':case 'playNext':{
  const add=ids(target).filter(x=>x!==prefs.id)
  let rest=q.filter(x=>!add.includes(x))
  rest.splice(key==='playNext'?rest.indexOf(prefs.id)+1:rest.length,0,...add)
  prefs.queue=rest;save();notify(add.length?'已更新播放队列':'当前正在播放')
  if(overlay==='queue')openQueue(false)
  break
 }
 case 'toList':listTarget=ids(target);chooseList();break
 case 'fromList':{
  let l=prefs.playlists.find(l=>l.id===folder.key.slice(2))
  l.ids=l.ids.filter(id=>id!==contextId);save();openFolder(folder.key);break
 }
 case 'createFor':listEditor(true,true);break
 case 'newList':listEditor(true,false);break
 case 'editList':listEditor(false,false);break
 case 'deleteList':pane('confirm','删除这张歌单？','<p>歌曲仍会保留在音乐库。</p>'+option('deleteListNow','删除歌单','trash','danger'));break
 case 'deleteListNow':prefs.playlists=prefs.playlists.filter(l=>l.id!==folder.key.slice(2));save();closeAside();folder=null;render();break
 case 'locate':desk.locate(contextId);break
 case 'forget':listTarget=ids(target);pane('confirm','从音乐库移除？','<p>将移除 '+listTarget.length+' 首歌曲，电脑上的原文件会保留。</p>'+option('forgetNow','确认移除','trash','danger'));break
 case 'forgetNow':
  await desk.remove(listTarget);lastId=prefs.id
  for(const k of listTarget){all.delete(k);delete prefs.custom[k];delete prefs.offsets[k];delete prefs.tags[k]}
  prefs.liked=prefs.liked.filter(k=>all.has(k));prefs.history=prefs.history.filter(k=>all.has(k))
  for(let l of prefs.playlists)l.ids=l.ids.filter(k=>all.has(k))
  closeAside();refreshLibrary();if(!now())expand(false);save();break
 case 'clearSearch':query='';$('#search').value='';searchRows();$('#search').focus();break
 }
}
let dragShelf=null,skipClick=false,keyboardNavigation=false
document.addEventListener('pointerdown',()=>{keyboardNavigation=false},{capture:true})
document.addEventListener('click',e=>{
 if(skipClick&&e.detail){skipClick=false;return}
 const hit=s=>e.target.closest(s)
 const el=hit('[data-act]'),id=hit('[data-id]')?.dataset.id
 if(!hit('#popover')&&el?.dataset.act!=='volume')closePopup()
 if(hit('[data-line]')){
  const i=+hit('[data-line]').dataset.line,w=words[i]
  if(!w)return
  releaseScroll(false);closeAside()
  seek(w.time!==null?w.time-(prefs.offsets[prefs.id]||0):duration()*i/words.length)
  if(!playing())start()
 }else if(hit('[data-tab]')){
   tab=hit('[data-tab]').dataset.tab;render(true)
 }else if(hit('[data-sort]')){
  let k=hit('[data-sort]').dataset.sort;prefs.reverse=prefs.sort===k?!prefs.reverse:false;prefs.sort=k
  render(true);save()
 }else if(hit('[data-list]')){
  const l=prefs.playlists.find(l=>l.id===hit('[data-list]').dataset.list)
  l.ids=[...new Set([...l.ids,...listTarget])]
  closeAside();save();notify('已添加到「'+l.name+'」')
  if(folder?.key==='p:'+l.id)openFolder(folder.key)
  else if(tab==='lists')render()
 }else if(hit('[data-pref]')){
  const k=hit('[data-pref]').dataset.pref
  prefs[k]=!prefs[k];hit('[data-pref]').querySelector('i').classList.toggle('on',prefs[k])
  if(k==='showDemo'){
   lastId=prefs.id;refreshLibrary();if(!now()){expand(false);closeAside()}
  }else if(k==='artMotion')document.body.classList.toggle('still',!prefs.artMotion)
  else if(['roman','translation','blur'].includes(k))paintWords()
  save()
 }else if(el)act(el.dataset.act,el,id)
 else if(hit('.record'))shelf(+hit('.record').dataset.idx)
 else if(hit('#shade'))closeAside()
})
document.addEventListener('contextmenu',e=>{
 if(e.target.matches('input,textarea'))return
 e.preventDefault()
 const el=e.target.closest('[data-id],.heroArt,.song')
 if(el)menu(el,el.dataset.id||prefs.id,el.classList.contains('record')?'album':'song')
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.dataset.range==='vol')setVolume(+el.value/100)
 if(el.dataset.range==='seek'){
  if(!dragging)releaseScroll(false)
  originalTime=duration()*el.value/10000;dragging=true
  for(const s of $$('[data-range=seek]'))s.value=el.value
  setTime()
 }
})
document.addEventListener('change',e=>{
 const el=e.target,k=el.dataset.pick
 if(el.dataset.range==='seek'){dragging=false;seek(duration()*el.value/10000)}
 if(k){
  prefs[k]=Number(el.value)
  if(k==='speed'){sound.playbackRate=prefs.speed;updateMediaPosition()}
  if(k==='textSize')paintWords()
  save()
 }
})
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


function escKey(){
 if(popup)closePopup()
 else if(overlay)closeAside()
 else if(mini)desk.window('mini')
 else if(full)desk.window('full')
 else if(expanded)expand(false)
 else if(folder){folder=null;render(true)}
 else modes('library','albums')
}
document.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
 if(k==='tab'){keyboardNavigation=true;return}
 if(k==='escape'){keyboardNavigation=false;e.preventDefault();return escKey()}
 if(!e.isComposing&&k==='enter'&&e.target.id==='search'){
   e.preventDefault()
   if(sf.length){act('row',null,sf[0].id);e.target.blur()}
   return
 }
 if(e.target.closest('input:not([type=range]),select,textarea')||overlay==='editProfile'&&e.target.closest('form'))return
 if(e.isComposing)return
 let action=''
 if(!expanded&&$('#shelf')&&['home','end'].includes(k)){e.preventDefault();shelf(k==='home'?0:albumList.length-1);return}
 if(ctrl&&k==='o')action=e.shiftKey?'dir':'files'
 else if(ctrl&&k==='f')action='search'
 else if(ctrl&&k===',')action='settings'
 else if(k==='arrowright'||k==='arrowleft'){
   const d=k==='arrowright'?1:-1
   if(ctrl)advance(d)
   else if(expanded||mini||!$('#shelf'))seek(sound.currentTime+d*5)
   else shelf(chosen+d)
 }else if(k==='arrowup'||k==='arrowdown')setVolume(prefs.vol+(k==='arrowup' ? .05 : -.05))
 else if(k==='enter'&&keyboardNavigation&&e.target.closest('button:focus-visible'))return
 else if(k==='enter'&&keyboardNavigation&&e.target.matches('.row:focus-visible')){e.preventDefault();e.target.click();return}
 else if(k==='enter')action=mini?'mini':expanded?'collapse':'expand'
 else if(!ctrl){action={' ':'toggle',m:'mute',f11:'full',l:'like',q:'queue'}[k];if(!action)return}
 else return
 e.preventDefault()
 if(e.repeat&&action)return
 if(action&&(!mini||['toggle','mute','like','mini','files','dir'].includes(action)))act(action)
})
window.addEventListener('dragover',e=>{e.preventDefault();$('#drag').classList.add('show')})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drag').classList.remove('show')})
window.addEventListener('drop',async e=>{
 e.preventDefault();$('#drag').classList.remove('show')
 const id=prefs.id
 try{
  const data=await desk.drop([...e.dataTransfer.files])
  if(typeof data==='string')attach(data,id)
 }catch{notify('无法读取拖入的文件')}
})
window.addEventListener('resize',()=>{
 bookcase?.measure()
 transitionPlayer.measure()
 closePopup()
 if(expanded)syncLyrics(sound.currentTime,true)
})
let importIds=[]
desk.listen('scan',v=>{
 if(v.start){importIds=[];return notify('正在读取音乐…',0)}
 if(v.error)return notify('部分文件无法读取，请检查文件位置和权限')
 if(v.items){
  for(const t of v.items){all.set(t.id,t);importIds.push(t.id)}
  if(v.play){prefs.queue=[...importIds];openTrack(importIds[0])}
  notify('已读取 '+v.count+' 首',0)
 }
 if(v.done){
  if(!v.count)return notify('没有找到可读取的音频文件')
  prefs.queue=[...new Set([...prefs.queue,...importIds])]
  if(!now()||(now().demo&&!playing()&&!expanded))openTrack(importIds[0],false)
  prefs.album=importIds[0];mode='library';folder=null;tab='albums';render(true);save()
  if(overlay==='queue')openQueue(false)
  notify(v.added?'已添加 '+v.added+' 首歌曲':'已更新 '+v.count+' 首歌曲的信息')
 }
})
desk.listen('mode',v=>{
 full=v.full;mini=v.mini
 if(mini)transitionPlayer.finish()
 document.body.classList.toggle('mini',mini)
 $('#window [data-act=max]').innerHTML=icon(v.max||v.full?'restore':'max')
 if(expanded)requestAnimationFrame(()=>syncLyrics(sound.currentTime,true))
})
window.addEventListener('beforeunload',()=>{sound.credit?.();flushLedger(true);prefs.pos=prefs.resume?(sound.readyState?sound.currentTime:prefs.pos):0;save(true)})
if(navigator.mediaSession){
 for(let [key,handler] of Object.entries({play:start,pause,previoustrack:()=>advance(-1),nexttrack:()=>advance(1),seekto:v=>seek(v.seekTime),seekbackward:()=>seek(sound.currentTime-10),seekforward:()=>seek(sound.currentTime+10)})){
  try{navigator.mediaSession.setActionHandler(key,handler)}catch{}
 }
}
setInterval(()=>{if(playing())save()},8000)
if(account.removed)forgetSamplePrefs()
build();tidy();render()
openTrack(prefs.id,false,prefs.resume?prefs.pos:0)
scheduleMeter();desk.ready()
