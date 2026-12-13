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
