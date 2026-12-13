'use strict'
const fs=require('node:fs')
const path=require('node:path')
const validId=/^(?:d(?:[0-9]|1[01])|f[0-9a-f]{32})$/
const monthDay=/^\d{4}-\d{2}-\d{2}$/
const positive=x=>Number.isFinite(x)&&x>=0?Math.round(x):0
const crop=(v,n)=>typeof v==='string'?v.trim().slice(0,n):''
function identity(v={}){
 const picture=crop(v.avatar,750000)
 return {
  name:crop(v.name,24)||'Mori',signature:crop(v.signature,88),status:crop(v.status,18),
  accent:Number.isInteger(v.accent)&&v.accent>=0&&v.accent<6?v.accent:0,
  avatar:/^data:image\/(?:webp|jpeg|png);base64,[a-zA-Z0-9+/=]+$/.test(picture)?picture:''
 }
}
function read(file){
 try{return JSON.parse(fs.readFileSync(file,'utf8'))||{}}catch{return {}}
}
function write(file,obj){
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file+'.tmp',JSON.stringify(obj))
 fs.renameSync(file+'.tmp',file)
}
function init({app,ipcMain,dir,send}){
 const profileFile=path.join(dir,'personal.json'),statsFile=path.join(dir,'listening.json')
 const portable=app.isPackaged&&process.platform==='win32'
 const marker=path.join(portable?path.join(app.getPath('appData'),'Mori'):dir,'no-samples')
 let profile=identity(read(profileFile)), removed=fs.existsSync(marker)
 const totals={songs:{},days:{}}
 function apply(delta={}){
  for(const [id,v] of Object.entries(delta.songs||{})){
   if(!validId.test(id)||!v||removed&&id.startsWith('d'))continue
   totals.songs[id]={ms:positive(v.ms),plays:positive(v.plays),last:positive(v.last)}
  }
  for(const [day,d] of Object.entries(delta.days||{})){
   if(!monthDay.test(day)||!d)continue
   const own=positive(d.own),demo=removed?0:positive(d.demo)
   if(own||demo)totals.days[day]={own,demo}
  }
 }
 apply(read(statsFile))
 ipcMain.handle('account',()=>({profile,totals,removed}))
 ipcMain.handle('personal',(_,data)=>{
  const next=identity(data)
  write(profileFile,next);profile=next;return profile
 })
 const flush=(_,delta)=>{
  try{apply(delta);write(statsFile,totals);return true}
  catch{send('save-error','听歌记录未保存，请检查磁盘可用空间');return false}
 }
 ipcMain.on('progress-log',flush)
 ipcMain.on('progress-end',(e,delta)=>{e.returnValue=flush(e,delta)})
 ipcMain.handle('remove-samples',()=>{
  // The opt-out also tells the portable launcher not to unpack the demo audio.
  write(marker,{removed:true})
  removed=true
  for(const key of Object.keys(totals.songs))if(key.startsWith('d'))delete totals.songs[key]
  for(const [day,entry] of Object.entries(totals.days)){
   entry.demo=0
   if(!entry.own)delete totals.days[day]
  }
  try{write(statsFile,totals)}catch{send('save-error','听歌记录未保存，请检查磁盘可用空间')}
  if(portable){
   // Only the twelve bundled temporary files. No imported paths are passed here.
   const bundle=path.join(process.resourcesPath,'app.asar.unpacked','media')
   const clear=()=>Promise.allSettled(Array.from({length:12},(_,i)=>
    fs.promises.unlink(path.join(bundle,String(i)+(i===2?'.flac':'.ogg')))))
   setTimeout(clear,750).unref();setTimeout(clear,5200).unref()
  }
  return true
 })
}
module.exports={init}
