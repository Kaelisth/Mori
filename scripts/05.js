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
/* include input.js */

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
