'use strict'
const {_electron:electron}=require('playwright-core')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const executablePath=path.resolve(process.env.MORI_ELECTRON||'.cache/linux/electron')
const packed='pkg/Mori/resources/app.asar'

for (const name of ['logs','testprofiles']) fs.mkdirSync(name,{recursive:true})

async function launch({profile,size=[945,559],build='app',scale=1}={}){
 const user=profile||fs.mkdtempSync(path.resolve('testprofiles/session-'))
 const display=process.env.TEST_DISPLAY||process.env.DISPLAY
 if (!fs.existsSync(executablePath)) throw new Error('找不到 Linux Electron，可通过 MORI_ELECTRON 指定路径。'+executablePath)
 if (!fs.existsSync(build)) throw new Error('找不到应用目录或 ASAR。'+build)
 if (!display) throw new Error('请在独立的 Xvfb 显示器中运行。详见 tests/README.md')
 const app=await electron.launch({
  executablePath,
  args:['--disable-dev-shm-usage','--force-device-scale-factor='+scale,'--user-data-dir='+user,path.resolve(build)],
  env:{...process.env,DISPLAY:display}
 })
 try {
  const p=await app.firstWindow()
  const errors=[]
  p.on('pageerror',e=>{errors.push(String(e));console.log('ERROR',String(e).slice(0,200))})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,190))})
  p.setDefaultTimeout(10500)
  await p.waitForSelector('.record,.empty')
  const wait=n=>p.waitForTimeout(n)
  const resize=async(width,height)=>{
   await app.evaluate(({BrowserWindow},[width,height])=>BrowserWindow.getAllWindows()[0].setBounds({x:0,y:0,width,height}),[width,height])
   await wait(220)
  }
  await resize(...size)
  const click=s=>p.locator(s).first().click(),key=k=>p.keyboard.press(k),shot=n=>p.screenshot({path:'logs/'+n+'.png'}),act=selector=>p.locator(selector).first().evaluate(n=>n.click())
  return {app,p,errors,wait,resize,click,key,shot,act,user,done:async()=>{await app.close();assert.deepEqual(errors,[])}}
 } catch (error) {
  await app.close()
  throw error
 }
}
module.exports={launch,assert,path,fs,packed}
