import fs from 'node:fs'
import * as R from 'resedit'
import pngToIco from 'png-to-ico'
import {flipFuses,FuseVersion,FuseV1Options} from '@electron/fuses'
const target='pkg/Mori'
fs.mkdirSync(target+'/resources',{recursive:true})
fs.mkdirSync(target+'/locales',{recursive:true})
const src='.cache/windows/'
for(const f of fs.readdirSync(src))if(!['electron.exe','resources','locales'].includes(f))fs.copyFileSync(src+f,target+'/'+f)
for(const lang of ['zh-CN','zh-TW','en-US','ja'])fs.copyFileSync(src+'locales/'+lang+'.pak',target+'/locales/'+lang+'.pak')
const data=await pngToIco('app/media/logo.png')
fs.writeFileSync('pkg/mori.ico',data)
const file=R.NtExecutable.from(fs.readFileSync(src+'electron.exe'),{ignoreCert:true}),res=R.NtExecutableResource.from(file)
const icons=R.Data.IconFile.from(data)
R.Resource.IconGroupEntry.replaceIconsForResource(res.entries,1,1033,icons.icons.map(x=>x.data))
let vi=R.Resource.VersionInfo.fromEntries(res.entries)[0]
vi.setFileVersion(1,1,0,0,1033);vi.setProductVersion(1,1,0,0,1033)
vi.setStringValues({lang:1033,codepage:1200},{ProductName:'Mori',FileDescription:'Mori 音乐播放器',OriginalFilename:'Mori.exe',InternalName:'Mori',CompanyName:'Mori',LegalCopyright:'Mori 2026 · Electron (MIT)'})
vi.outputToResourceEntries(res.entries);res.outputResource(file)
fs.writeFileSync(target+'/Mori.exe',Buffer.from(file.generate()))
await flipFuses(target+'/Mori.exe',{version:FuseVersion.V1,
 [FuseV1Options.RunAsNode]:false,[FuseV1Options.EnableNodeOptionsEnvironmentVariable]:false,
 [FuseV1Options.EnableNodeCliInspectArguments]:false,[FuseV1Options.OnlyLoadAppFromAsar]:true})
console.log('Runtime ready')
