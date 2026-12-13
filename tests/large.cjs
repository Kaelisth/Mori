const {launch,assert,path,fs}=require('./harness.cjs')
const profile=path.resolve('testprofiles/scale-'+Date.now()),size=Number(process.argv[2])||10000
fs.mkdirSync(profile,{recursive:true})
const local=Array.from({length:size},(_,i)=>({
 id:'f'+String(i).padStart(32,'0'),album:'第 '+i+' 张专辑',title:'第 '+i+' 首歌曲',artist:'艺人 '+i%710,albumArtist:'艺人 '+i%710,year:2026-(Math.round(i/60)%56),no:1,
 quality:'OGG · 44.1 kHz',duration:53.1,format:'OGG',path:path.resolve('app/media/1.ogg'),coverPath:i%9===0?path.resolve('app/media/1.png'):''
}))
let id=local.at(-1).id
fs.writeFileSync(path.join(profile,'library.json'),JSON.stringify(local))
;(async()=>{
 const mark=Date.now()
 const {app,p,done,click,key,act,wait,shot,resize}=await launch({profile,build:process.argv[3]||'app'})
 const num=sel=>p.locator(sel).count()
 try{
  console.log('startup',size,Date.now()-mark,'ms',await num('.record'),'records')
  await key('End');await wait(700)
  console.log('End',await num('.record'),await p.locator('.record.open').getAttribute('data-idx'))
  assert.ok(await num('.record')<60)
  for(const n of [33,66,13,98,45]){
   const t=await p.locator('#timeline').boundingBox()
   await p.mouse.click(t.x+t.width*n*.01,t.y+t.height/2)
   await wait(260)
   console.log(n,'%',await num('.record'),await p.locator('.record.open').getAttribute('data-idx'))
   assert.equal(await num('.record.open'),1)
  }
  await key('Control+f');await p.fill('#search','第 '+(size-1)+' 首歌曲');await click('.row')
  await wait(450)
  console.log('playing',await p.title())
  let start=Date.now()
  await key('q')
  await p.waitForSelector('#queueRows .row.current')
  await wait(270)
  console.log('queue end',Date.now()-start,'ms with wait',await num('#queueRows .row'),await p.locator('#queueRows .row.current').getAttribute('aria-posinset'))
  assert.ok(await num('#queueRows .row')<=90)
  const row=await p.locator('#queueRows .row.current').boundingBox()
  assert.ok(row.y>60&&row.y+row.height<559)
  const scroll=p.locator('#queueRows .scroller')
  for(const f of [0,.25,.5,.9,1]){
   await scroll.evaluate((e,f)=>e.scrollTop=(e.scrollHeight-e.clientHeight)*f,f);await wait(100)
   let visible=await scroll.evaluate(e=>{
    let r=e.getBoundingClientRect()
    const a=[...e.querySelectorAll('.row')].map(n=>[+n.getAttribute('aria-posinset'),n.getBoundingClientRect().top-r.top,n.getBoundingClientRect().bottom-r.top]).filter(v=>v[2]>=0&&v[1]<r.height)
    return [a[0],a.at(-1),r.height]
   })
   console.log('scroll',f,visible)
   assert.ok(visible[0][1]<1&&visible[1][2]>=visible[2]-1)
  }
  await resize(1150,680);await wait(200)
  const newrow=await p.locator('#queueRows .row.current').boundingBox()
  if(!newrow||newrow.y>680)throw Error('anchor lost')
  await key('Escape')
  await click('[data-act=library]');await click('[data-tab=songs]')
  const sc=p.locator('main .songtable')
  await sc.evaluate(el=>el.scrollTop=el.scrollHeight*.61);await wait(220)
  console.log('main rows',await num('main .row'))
  await shot('large')
  assert.ok(await num('main .row')<105)
  await click('[data-tab=albums]');await wait(360);await shot('large-albums')
  console.log('PASS')
 }catch(e){await shot('large-failed');throw e}finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
