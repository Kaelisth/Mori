// Offline motion preview. Capture actual Chromium frames from the packaged
// windows ASAR with an exact media clock. The application remains unmodified.
const {launch,assert,path,fs}=require('./harness.cjs')
const w=+(process.argv[2]||1600),h=+(process.argv[3]||946)
const fps=+(process.argv[4]||60),directory=path.resolve('logs'),name=process.argv[5]||'demo',i0=+(process.argv[6]||0),i1=+(process.argv[7]||Math.round(21.6*fps))
const start=7.35,build=process.argv[8]||'pkg/Mori/resources/app.asar'
;(async()=>{
 const {app,p,done,wait,key,act,shot}=await launch({size:[w,h],build})
 try{
  await p.mouse.move(3,77)
  for(let i=0;i<5;i++)await key('ArrowUp')
  await act('#bar [data-act=shuffle]')
  await wait(1830)
  const init=await app.evaluate(({BrowserWindow},o)=>{
   const proc=process.getBuiltinModule('node:child_process')
   const fs=process.getBuiltinModule('node:fs')
   const target=o.directory+'/'+o.name+'.mp4'
   const output=proc.spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','bgra','-video_size',o.w+'x'+o.h,'-framerate',String(o.fps),'-i','pipe:0','-ss',String(o.start+o.i0/o.fps),'-i',o.audio,'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-af','afade=t=in:st=0:d=0.35,afade=t=out:st='+Math.max(0,(o.i1-o.i0)/o.fps-1.2)+':d=1.19','-t',String((o.i1-o.i0)/o.fps),'-c:v','libx264','-crf','14','-preset','veryfast','-threads','2','-g',String(o.fps*2),'-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',target],{stdio:['pipe','ignore','pipe']})
   let error=''
   output.stderr.on('data',v=>error+=String(v))
   output.stdin.on('error',e=>error+=String(e))
   const end=new Promise(r=>output.once('close',c=>r([c,error])))
   globalThis.movie={
    write:async flag=>{
     if(error)throw new Error(error)
     const img=await BrowserWindow.getAllWindows()[0].webContents.capturePage()
     const size=img.getSize(),data=img.getBitmap()
     if(data.length!==o.w*o.h*4)throw new Error('Capture size expected '+o.w+'x'+o.h+', actual '+JSON.stringify(size)+' '+data.length)
     if(flag)fs.writeFileSync(o.directory+'/'+o.name+'-'+flag+'.png',img.toPNG())
     if(!output.stdin.write(data))await new Promise((r,j)=>{output.stdin.once('drain',r)})
    },
    finish:()=>{output.stdin.end();return end}
   }
   return BrowserWindow.getAllWindows()[0].getSize()
  },{w,h,fps,directory,name,i0,i1,start,audio:path.resolve('app/media/2.flac')})
  console.log('renderer',init,'frames',i0,i1)
  assert.deepEqual(init,[w,h])
  await p.evaluate(async ([fps,start])=>{
   const $=s=>document.querySelector(s),realFrame=window.requestAnimationFrame.bind(window)
   const native=HTMLMediaElement.prototype.play
   let sound,t0=performance.now(),stamp=t0,seq=0,t=0
   const buffer=new Map()
   HTMLMediaElement.prototype.play=function(...a){
    sound=this;sound.muted=true
    HTMLMediaElement.prototype.play=native
    return native.apply(this,a)
   }
   const player=$('#bar [data-act=toggle]'),range=$('#bar [data-range=seek]')
   range.value=Math.round(start/300.08*10000)
   range.dispatchEvent(new Event('change',{bubbles:true}))
   window.requestAnimationFrame=f=>{buffer.set(++seq,f);return seq}
   window.cancelAnimationFrame=i=>buffer.delete(i)
   player.click()
   await new Promise((r,j)=>{if(!sound)return j('no sound');sound.addEventListener('playing',r,{once:true})})
   sound.playbackRate=.125
   Object.defineProperty(sound,'currentTime',{configurable:true,get:()=>start+t})
   const firstTime=performance.now()
   t0=stamp=firstTime
   performance.now=()=>stamp
   const startFx=new WeakMap(),complete=new WeakSet()
   const hold=()=>{
    document.body.offsetHeight
    for(const a of document.getAnimations()){
     if(complete.has(a))continue
     if(!startFx.has(a)){startFx.set(a,stamp);a.pause()}
     const age=stamp-startFx.get(a),end=a.effect.getComputedTiming().endTime
     if(age>=end){
      try{a.finish()}catch{}
      complete.add(a)
     }else a.currentTime=age
    }
   }
   const events=[
     [1.03,'3'],[2.12,'4'],[2.66,'3'],[2.93,'2'],[3.20,'1'],[4.07,'2'],
     [4.97,'.song'],[14.96,'#viewModes [data-act=lyrics]'],[16.06,'#viewModes [data-act=lyrics]'],
     [18.66,'#handle'],[19.78,'1']
   ]
   window.drawMovie=async (index,nopaint)=>{
    t=index/fps;stamp=t0+t*1000
    const tasks=[...buffer.values()];buffer.clear()
    for(const f of tasks)f(stamp)
    while(events.length&&t+.0001>=events[0][0]){
     const [tm,action]=events.shift()
     let node=/^\d+$/.test(action)?$('[data-idx="'+action+'"] .spine'):$(action)
     if(!node)throw Error('No action '+action)
     node.click()
    }
    hold()
    if(nopaint)return null
    await new Promise(r=>realFrame(()=>r()))
    return [index,document.body.className,$('.open')?.dataset.idx,$('.focus')?.dataset.line,$('#bar .elapsed').textContent,Math.round($('.open')?.getBoundingClientRect().width),Math.round($('.flight')?.getBoundingClientRect().width||0),Math.round($('.focus')?.getBoundingClientRect().y||0)]
   }
  },[fps,start])
  const now=Date.now(),frames=[]
  const keys=new Set([0,1.15,1.32,2.38,3.12,4.36,5.09,5.3,5.8,6.13,8.18,8.3,9.33,11.25,15.38,16.31,18.83,20.8].map(t=>Math.round(fps*t)))
  if(i0)await p.evaluate(i0=>{for(let i=0;i<i0;i++)drawMovie(i,true)},i0)
  for(let i=i0;i<i1;i++){
   let frame=await p.evaluate(i=>drawMovie(i,false),i)
   frames.push(frame)
   await app.evaluate(({},flag)=>movie.write(flag),keys.has(i)?String(i):null)
   if(i%fps===0)console.log(i,Math.round((Date.now()-now)/100)/10+'s',frame.slice(1).join(' '))
  }
  const result=await app.evaluate(()=>movie.finish())
  console.log('video',result)
  assert.equal(result[0],0)
  fs.writeFileSync(directory+'/'+name+'.json',JSON.stringify(frames))
 }finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
