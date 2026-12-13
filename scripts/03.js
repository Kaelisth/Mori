let releaseWords,previewIndex=-1,backgroundKey=0
/* include wash.js *//* include word.js */
/* include player.js */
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
