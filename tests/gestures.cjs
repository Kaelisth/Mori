const {launch,assert,path,fs}=require('./harness.cjs')
const id=process.argv[2]||'gestures'
const build=process.argv[3]||'app'
;(async()=>{
 const {app,p,done,wait,click,act,key,resize,shot}=await launch({build})
 const rect=s=>p.locator(s).first().boundingBox()
 const selected=()=>p.locator('.record.open').getAttribute('data-idx')
 const focused=()=>p.locator('.line.focus').getAttribute('data-line')
 const body=()=>p.locator('body').getAttribute('class')
 const seek=async f=>p.locator('#hero input[data-range=seek]').evaluate((e,f)=>{
  e.value=String(Math.floor(f*10000));for(let type of ['input','change'])e.dispatchEvent(new Event(type,{bubbles:true}))
 },f)
 const drag=async(a,b,c=10)=>{
  await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:c});await p.mouse.up()
 }
 const state=()=>p.evaluate(()=>({style:document.body.className,flights:document.querySelectorAll('.flight').length,hidden:document.hidden,opacity:getComputedStyle(document.querySelector('#expanded')).opacity,hero:getComputedStyle(document.querySelector('.heroArt')).visibility,thumb:getComputedStyle(document.querySelector('#bar .thumb')).visibility}))
 try{
  await wait(500);await drag([611,300],[385,307]);await wait(710)
  console.log('shelf drag',await selected())
  await drag([180,455],[740,457],14);await wait(740)
  console.log('ruler drag',await selected())
  assert.equal(await selected(),'9')
  await p.mouse.move(632,211);await p.mouse.wheel(0,-98);await wait(680);assert.equal(await selected(),'8')
  await key('Home');await wait(680);assert.equal(await selected(),'0')
  await drag([290,260],[630,259],20);await wait(680);assert.equal(await selected(),'0')
  await key('ArrowRight');await wait(760)
  await click('.song');await wait(920)
  console.log('enter',await state())
  await drag([470,17],[470,65]);await wait(880)
  console.log('hold',await state());assert.match(await body(),/expanded/)
  await drag([470,19],[484,350]);await wait(850)
  console.log('collapse',await state());assert.doesNotMatch(await body(),/expanded/)
  await key('Enter');await wait(130);await act('#viewModes [data-act=lyrics]');await wait(144);await key('Escape');await wait(120);await key('Enter');await wait(850)
  console.log('reentry with hidden lyrics',await state())
  assert.equal((await state()).flights,0)
  let hero=await rect('.heroArt')
  console.log('no lyrics hero',hero)
  assert.ok(Math.abs(hero.x+hero.width*.5-472.5)<1)
  await act('#viewModes [data-act=lyrics]');await wait(920)
  assert.ok(Math.abs((await rect('.heroArt')).x-73)<1)
  await seek(.39);await wait(610)
  await click('[data-act=copy]');await wait(240)
  console.log('clipboard',await p.locator('#notice').textContent(),JSON.stringify((await app.evaluate(({clipboard})=>clipboard.readText())).slice(0,30)))
  await resize(1260,740)
  await p.mouse.move(799,324);await p.mouse.wheel(0,110);await wait(280)
  console.log('preview',await focused())
  await drag([805,472],[814,152],20)
  console.log('drag lyrics',await focused(),await p.locator('#words').getAttribute('class'))
  await wait(3790);console.log('resume',await focused(),await p.locator('#words').getAttribute('class'))
  const lyrics=path.resolve('logs/'+id+'.lrc')
  const phrases=['很短的句子','让我们一起走到那条细细的溪流汇入大海的地方','遠く離れた街を歩きながら、まだあの春の日の夢を見ている','Only the quiet voice of the waves returns at the edge of this long summer, as we stand listening to the old city sing.','星星','月光走过这扇窗户，照亮我书桌上摊开的地图。那些在地图上密密麻麻的地名，写着我们要去的每一个地方。','ひとりきりの窓辺で']
  const lrc=Array.from({length:289},(_,i)=>{
   const stamp='['+String(Math.floor(i/60)).padStart(2,'0')+':'+String(i%60).padStart(2,'0')+'.00]'
   return stamp+phrases[i%7]+(i%2?'\n'+stamp+'这一行是同步翻译文本':'')+(i%3?'':'\n'+stamp+'同步的第三行读音')
  }).join('\n')
  fs.writeFileSync(lyrics,lrc)
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({filePaths:[file]})},lyrics)
  await click('[data-act=lyricSettings]');await click('aside [data-act=attach]');await wait(560);await seek(0);await wait(440)
  await p.mouse.move(9,82)
  let a=await p.evaluate(async()=>{
   const out=[]
   let t=performance.now(),i=0,seq=[0,1,2,3,4,5,6,5,4,3,4,5,6,7,8,9,10,13,11,8,7,6,9,8,5,2,3,2,1,0,10,4]
   const tick=()=>new Promise(r=>requestAnimationFrame(r))
   const range=document.querySelector('#hero [data-range=seek]')
   while(i<seq.length||performance.now()-t<940){
    if(i<seq.length&&performance.now()-t>(i<8?485:110)){
      range.value=String(Math.round((seq[i++]+.2)/300.08*10000))
      for(let type of ['input','change'])range.dispatchEvent(new Event(type,{bubbles:true}))
      t=performance.now()
    }
    let rows=[...document.querySelectorAll('.line')].sort((a,b)=>a.dataset.line-b.dataset.line).map(n=>{
     let b=n.firstElementChild.getBoundingClientRect()
     return {top:b.top,bottom:b.bottom,h:b.height,focus:n.classList.contains('focus'),i:+n.dataset.line}
    })
    let visible=rows.filter(r=>r.top<innerHeight-68&&r.bottom>64)
    const gaps=visible.slice(1).map((r,j)=>r.top-visible[j].bottom)
    const gap=Math.min(...gaps)
    const k=gaps.indexOf(gap)
    out.push({step:i,gap,visible:visible.length,at:visible[k]?.i})
    await tick()
   }
   return out
  })
  fs.writeFileSync('logs/'+id+'-frames.json',JSON.stringify(a))
  console.log('long text motion',a.length,'frames; negative gaps',a.filter(q=>q.gap<0).length,'min',a.sort((a,b)=>a.gap-b.gap).slice(0,3))
  assert.ok(a.every(q=>q.gap>=0),'长歌词重叠')
  await click('[data-act=lyricSettings]');await p.selectOption('select[data-pick=textSize]','1.35');await key('Escape')
  await wait(500)
  for(const [w,h]of [[945,559],[820,508],[1200,812],[1600,900],[1400,647],[1050,850]]){
   await resize(w,h);await seek(5.4/300.08);await wait(900)
   const [text,words,cover,volume,rail]=await Promise.all(['.focus .verseText','#words','.heroArt','#hero .louder','#tools'].map(rect))
   console.log('size',w,h,'bounds',...([text.y,words.y+words.height-(text.y+text.height),text.x+text.width-rail.x,cover.y,h-(volume.y+volume.height)].map(n=>Math.round(n))))
   if(w===945||w===1200)await shot(id+'-long'+w)
  }
  await resize(945,559);await key('Escape');await wait(900)
  await p.emulateMedia({reducedMotion:'reduce'})
  await key('ArrowRight');await wait(50);assert.equal(await selected(),'2')
  await key('Enter');await wait(80);let v=await state();console.log('reduced motion',v);assert.equal(v.flights,0);assert.equal(v.opacity,'1')
  console.log('PASS')
 }catch(e){await shot(id+'-failure');throw e}finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
