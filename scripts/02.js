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
/* include rows.js */
function foreground(c){
 let [r,g,b]=c.slice(1).match(/../g).map(n=>parseInt(n,16))
 return r*.299+g*.587+b*.114>165?'#151417':'#fff'
}
/* include shelf.js */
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
