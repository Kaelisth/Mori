const { app, BrowserWindow, ipcMain, dialog, screen, shell, session, Menu, clipboard } = require('electron')
const path = require('node:path'), fs = require('node:fs')
const {pathToFileURL} = require('node:url')
const files = require('./files.cjs')
const ext = ['mp3','flac','m4a','aac','wav','ogg','opus','oga','webm']
let win, bounds, mini=false, wasMax=false, viewReady=false, pending=[], backlog=Promise.resolve()
const tracks=new Map()
app.setName('Mori')
app.setAppUserModelId('music.mori.desktop')
const dataDir = app.getPath('userData')
const db=path.join(dataDir,'library.json'), art=path.join(dataDir,'art'),layoutFile=path.join(dataDir,'frame.json')
const send=(channel,...args)=>{if(win&&!win.isDestroyed())win.webContents.send(channel,...args)}
const out=t=>({...t,src:pathToFileURL(t.path).href,cover:t.coverPath?pathToFileURL(t.coverPath).href:''})
function commit(){
  fs.writeFileSync(db+'.tmp',JSON.stringify([...tracks.values()]))
  fs.renameSync(db+'.tmp',db)
}
function importFiles(paths, play=false) {
  if(!paths.length)return
  if(!viewReady){pending.push(...paths);return}
  backlog=backlog.then(async()=>{
    send('scan',{start:true})
    const importedAt=Date.now()
    let count=0,added=0
    try{
      await files.scan(paths,art, async batch=>{
        if(!batch.length)return
        for(const item of batch){
          const old=tracks.get(item.id)
          if(!old)added++
          item.addedAt=old?.addedAt||importedAt
          item.order=old?.order??tracks.size
          tracks.set(item.id,item)
        }
        count+=batch.length
        send('scan',{items:batch.map(out),play,count})
        play=false
      })
      if(count)commit()
      send('scan',{done:true,count,added})
    }catch(err){console.error(err);send('scan',{error:true})}
  })
}
function argv(args){return args.filter(p=>path.isAbsolute(p)&&ext.includes(path.extname(p).slice(1).toLowerCase()))}
function launch(){
  fs.mkdirSync(art,{recursive:true})
  require('./local.cjs').init({app,ipcMain,dir:dataDir,send})
  if(fs.existsSync(db)){
    try{
      const entries=JSON.parse(fs.readFileSync(db,'utf8'))
      let changed=false
      for(const t of entries){
        if(!t.addedAt){t.addedAt=tracks.size+1;changed=true}
        if(t.order===undefined)t.order=tracks.size
        tracks.set(t.id,t)
      }
      if(changed)commit()
    }
    catch{fs.copyFileSync(db,db+'.bak')}
  }
  Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_,__,cb)=>cb(false))
  const primary=screen.getPrimaryDisplay().workArea
  let last
  try{
    const r=JSON.parse(fs.readFileSync(layoutFile,'utf8'))
    if(['x','y','width','height'].every(k=>Number.isSafeInteger(r[k]))&&r.width>=480&&r.height>=280)last=r
  }catch{}
  const area=last?screen.getDisplayMatching(last).workArea:primary
  const minWidth=Math.min(820,area.width),minHeight=Math.min(508,area.height)
  const width=Math.min(area.width,Math.max(minWidth,last?.width||Math.min(1440,Math.round(area.width*.89),Math.round(area.height*1.55))))
  const height=Math.min(area.height,Math.max(minHeight,last?.height||Math.round(width*559/945)))
  const x=last?Math.max(area.x,Math.min(area.x+area.width-width,last.x)):Math.round(area.x+(area.width-width)/2)
  const y=last?Math.max(area.y,Math.min(area.y+area.height-height,last.y)):Math.round(area.y+(area.height-height)/2)
  win=new BrowserWindow({x,y,width,height,minWidth,minHeight,
    frame:false,show:false,backgroundColor:'#0b0b0d',title:'Mori',autoHideMenuBar:true,
    icon:path.join(__dirname,'media/logo.png'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.once('ready-to-show',()=>{
    if(last?.maximized)win.maximize()
    win.show()
  })
  win.on('close',()=>{
    const r=mini&&bounds?bounds:win.getNormalBounds()
    try{fs.writeFileSync(layoutFile,JSON.stringify({...r,maximized:mini?wasMax:win.isMaximized()}))}catch{}
  })
  for(const n of ['enter-full-screen','leave-full-screen','maximize','unmaximize'])win.on(n,()=>send('mode',{max:win.isMaximized(),full:win.isFullScreen(),mini}))
  win.loadFile('index.html')
  importFiles(argv(process.argv),true)
}
if(!app.requestSingleInstanceLock()){app.quit()}else{
 app.on('second-instance',(_,args)=>{
  if(win){if(win.isMinimized())win.restore();win.focus()}
  importFiles(argv(args),true)
 })
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(launch)
}
ipcMain.handle('init',()=>[...tracks.values()].map(out))
ipcMain.handle('copyLine',(event,s)=>{
 if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||typeof s!=='string'||!s.trim()||s.length>2097152)return false
 clipboard.writeText(s)
 return true
})
ipcMain.on('ready',()=>{viewReady=true;importFiles(pending.splice(0),true)})
ipcMain.handle('drop',async(event,paths)=>{
  if(!win||event.sender!==win.webContents||!Array.isArray(paths))return
  const list=paths.filter(p=>typeof p==='string'&&path.isAbsolute(p))
  if(list.length===1&&/\.(lrc|yrc)$/i.test(list[0]))return files.readLyricFile(list[0])
  importFiles(list)
})
ipcMain.handle('choose',async(_,folder)=>{
  const {filePaths}=await dialog.showOpenDialog(win,{
   title:folder?'选择音乐文件夹':'添加本地音乐',properties:[folder?'openDirectory':'openFile','multiSelections'],
   filters:folder?[]:[{name:'音频文件',extensions:ext}]
  })
  importFiles(filePaths)
})
ipcMain.handle('lyrics',(_,id)=>tracks.has(id)?files.lyrics(tracks.get(id)):null)
ipcMain.handle('attach',async()=>{
  const {filePaths}=await dialog.showOpenDialog(win,{title:'选择歌词',properties:['openFile'],filters:[{name:'歌词',extensions:['lrc','txt','yrc']}]})
  if(filePaths.length)return files.readLyricFile(filePaths[0])
})
ipcMain.handle('remove',(_,ids)=>{for(let id of ids)tracks.delete(id);commit()})
ipcMain.on('locate',(_,id)=>{if(tracks.has(id))shell.showItemInFolder(tracks.get(id).path)})
ipcMain.on('window',(_,cmd)=>{
  switch(cmd){
    case 'close':win.close();break
    case 'min':win.minimize();break
    case 'max':if(win.isFullScreen())win.setFullScreen(false);else if(win.isMaximized())win.unmaximize();else win.maximize();break
    case 'full':win.setFullScreen(!win.isFullScreen());break
    case 'mini':{
      if(!mini){
        if(win.isFullScreen())win.setFullScreen(false)
        bounds=win.getNormalBounds();wasMax=win.isMaximized()
        if(wasMax)win.unmaximize()
        const r=screen.getDisplayMatching(bounds).workArea
        win.setMinimumSize(380,90)
        win.setBounds({width:402,height:94,x:r.x+r.width-427,y:r.y+r.height-119})
        win.setResizable(false)
        win.setAlwaysOnTop(true,'floating')
      }else{
        win.setResizable(true);win.setAlwaysOnTop(false);const area=screen.getDisplayMatching(bounds).workArea
        win.setMinimumSize(Math.min(area.width,820),Math.min(area.height,508))
        win.setBounds(bounds)
        if(wasMax)win.maximize()
      }
      mini=!mini
      send('mode',{max:win.isMaximized(),full:win.isFullScreen(),mini})
      break
    }
  }
})
