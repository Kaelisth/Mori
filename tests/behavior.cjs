const {launch,assert,fs,path}=require('./harness.cjs')
const target=process.argv[2]||'app'
;(async()=>{
 const profile=path.resolve('testprofiles/daily-'+Date.now())
 const {app,p,done,wait,click,act,key,resize,shot}=await launch({profile,build:target})
 try{
  const drop=async files=>{
   const picker=await p.evaluateHandle(()=>{const input=document.createElement('input');input.multiple=true;input.type='file';document.body.append(input);return input})
   await picker.asElement().setInputFiles(files)
   await picker.evaluate(i=>{const t=new DataTransfer();for(const f of i.files)t.items.add(f);window.dispatchEvent(new DragEvent('drop',{dataTransfer:t}));i.remove()})
  }
  await p.evaluate(()=>{
    const Native=window.Audio
    window.observed=[]
    window.Audio=class MonitoredAudio extends Native{
     constructor(){
       super();observed.push(this)
       this.testVolumes=[]
       this.addEventListener('volumechange',()=>this.testVolumes.push(this.volume))
     }
    }
    window.advanceTrack=dir=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:dir>0?'ArrowRight':'ArrowLeft',ctrlKey:true,bubbles:true}))
    window.activeAudio=()=>observed.at(-1)
    window.flags=()=>({
      live:observed.filter(a=>!a.paused&&!a.ended).length,playing:!activeAudio().paused,v:activeAudio().volume,sec:activeAudio().currentTime,hidden:document.hidden,
      wash:document.querySelectorAll('.wash').length,fly:document.querySelectorAll('.flight').length,hero:document.querySelectorAll('.heroArt .art').length
    })
   })
  await key('Control+ArrowRight');await p.waitForFunction(()=>observed.length>0&&!activeAudio().paused&&activeAudio().currentTime>.38)
  await key('Control+ArrowRight')
  await wait(1200)
  const first=await p.evaluate(()=>({frames:observed.map(a=>a.testVolumes),state:flags()}))
  console.log('manual crossfade',first.state,first.frames.map(v=>[v.length,v.at(0),v.at(-1)]))
  assert.ok(first.frames.at(-1).length>=4)
  assert.equal(first.state.live,1);assert.equal(first.state.v,.78)
  await p.evaluate(()=>{const a=activeAudio();a.currentTime=a.duration-2.45})
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].hide())
  await wait(4620)
  const hidden=await p.evaluate(()=>flags())
  console.log('in background',hidden)
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].show())
  assert.ok(hidden.v>.77);assert.equal(hidden.live,1);assert.ok(hidden.sec<6.8&&hidden.sec>1)
  await wait(470)
  await key('Enter');await wait(145)
  await resize(1320,803)
  for(let i=0;i<10;i++){await p.evaluate(()=>advanceTrack(1));await wait(42)}
  let readySince=Date.now()
  await p.waitForFunction(()=>{const q=flags();return q.live===1&&q.hero===1&&q.wash===1&&q.sec>.44},null,{timeout:10500})
  console.log("stabilized",Date.now()-readySince)
  const end=await p.evaluate(()=>flags())
  console.log('rapid changes and resize',end)
  assert.equal(end.hero,1);assert.equal(end.fly,0);assert.equal(end.wash,1);assert.equal(end.live,1)
  await act('#hero [data-act=shuffle]')
  const seq=[await p.title()]
  for(let j=0;j<11;j++){
   await p.evaluate(()=>advanceTrack(1));seq.push(await p.title())
  }
  console.log('shuffle round',new Set(seq).size)
  assert.equal(new Set(seq).size,12)
  for(let j=10;j>=7;j--){await key('Control+ArrowLeft');assert.equal(await p.title(),seq[j])}
  for(let j=8;j<=10;j++){await key('Control+ArrowRight');assert.equal(await p.title(),seq[j])}
  await act('#hero [data-act=shuffle]')
  await wait(660)
  if(await p.locator('.playing').count())await key('Space')
  await key('Escape');await wait(900)
  await key('Control+f');await p.fill('#search','四季ノ唄');await key('Enter');await wait(700)
  assert.match(await p.title(),/四季ノ唄/)
  await key('Enter');await wait(900)
  await drop([path.resolve('tests/fixtures/media/春潮.lrc')])
  await p.waitForFunction(()=>document.querySelector('.focus strong')?.textContent==='潮水带来春天')
  console.log('dropped lrc',await p.locator('.focus strong').innerText())
  await click('[data-act=copy]');await wait(220)
  const line=await app.evaluate(({clipboard})=>clipboard.readText())
  assert.ok(line.startsWith('潮水带来春天'))
  await act('[data-act=lyricSettings]');await wait(440);await click('[data-act=detach]');await wait(710)
  assert.match(await p.locator('.focus strong').innerText(),/また夜/)
  for(let b of ['plus','minus','minus','offset'])await act('[data-act='+b+']')
  assert.equal(await p.locator('[data-act=offset]').textContent(),'0 s')
  await key('Escape');await wait(950)
  await drop([path.resolve('tests/fixtures/media/春潮.flac'),path.resolve('tests/fixtures/media/Harbour.mp3')])
  await p.waitForFunction(()=>document.querySelector('[data-tab=songs] sup')?.textContent==='14')
  await key('Control+f');await p.fill('#search','春潮');await key('Enter');await wait(460);await key('Enter');await wait(900)
  assert.equal(await p.locator('.focus strong').textContent(),'潮水带来春天')
  assert.equal(await p.locator('.focus span').textContent(),'The spring tide arrives')
  assert.match(await p.locator('.focus small').textContent(),/chao shui/)
  await wait(350)
  await shot('user-media')
  console.log('three sidecars',await p.locator('.focus').innerText())
  await key('Space');await key('m')
  await key('ArrowRight');await wait(520)
  const current=await p.locator('#hero .elapsed').innerText()
  console.log('saving',current)
  await key('Escape');await wait(960)
  await resize(1170,711);await wait(250)
  console.log('PASS MEDIA')
 }catch(e){await shot('behavior-error');throw e}finally{await done()}
 const frame=JSON.parse(fs.readFileSync(path.join(profile,'frame.json')))
 console.log('frame',frame)
 assert.equal(frame.width,1170);assert.equal(frame.height,711)
 const raw=await launch({profile,build:target,size:[1170,711]})
 try{
  await raw.wait(680)
  assert.match(await raw.p.title(),/春潮/)
  const data=await raw.p.evaluate(()=>JSON.parse(localStorage.mori))
  console.log('restored',data.id,data.mute,data.pos)
  assert.ok(data.mute&&data.pos>=5);assert.ok(!await raw.p.locator('body.playing').count())
  console.log('PASS')
 }finally{await raw.done()}
})().catch(e=>{console.error(e);process.exitCode=1})
