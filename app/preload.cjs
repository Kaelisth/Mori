const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('desktop',{
 account:()=>ipcRenderer.invoke('account'),personal:v=>ipcRenderer.invoke('personal',v),
 progress:(patch,end)=>end?ipcRenderer.sendSync('progress-end',patch):ipcRenderer.send('progress-log',patch),
 removeSamples:()=>ipcRenderer.invoke('remove-samples'),
 init:()=>ipcRenderer.invoke('init'),ready:()=>ipcRenderer.send('ready'),
 window:cmd=>ipcRenderer.send('window',cmd),choose:folder=>ipcRenderer.invoke('choose',folder),
 copyLine:text=>ipcRenderer.invoke('copyLine',text),
 lyrics:id=>ipcRenderer.invoke('lyrics',id),attach:()=>ipcRenderer.invoke('attach'),
 remove:ids=>ipcRenderer.invoke('remove',ids),locate:id=>ipcRenderer.send('locate',id),
 drop:files=>ipcRenderer.invoke('drop',files.map(f=>webUtils.getPathForFile(f))),
 listen:(channel,cb)=>{if(['scan','mode','save-error'].includes(channel))ipcRenderer.on(channel,(_,v)=>cb(v))}
})
