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
