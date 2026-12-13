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
