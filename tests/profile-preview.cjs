const {launch,assert,fs,path}=require('./harness.cjs')
const build=process.argv[2]||'pkg/Mori/resources/app.asar',profile=path.resolve('testprofiles/actual-'+Date.now()),size=[1600,946]
;(async()=>{
 let w=await launch({profile,build,size})
 try{
  const {app,p,click,key,act,wait,shot}=w
  await click('#profile');await wait(460)
  await click('.editProfile');await wait(360)
  await p.fill('#personalEdit [name=name]','夏日来信')
  await p.fill('#personalEdit [name=status]','听歌中')
  await p.fill('#personalEdit [name=signature]','今晚的歌，留给窗外的月亮。')
  await click('[data-tone="1"]')
  await p.setInputFiles('#localPic',path.resolve('app/media/2.png'))
  await p.waitForSelector('#photoCrop')
  await click('#personalEdit [type=submit]');await wait(640)
  assert.equal(await p.locator('#profile img').count(),1)
  await act('header [data-act=library]');await wait(450)
  await click('[data-tab=artists]');await wait(460)
  await click('.card[data-id=d2]');await click('header [data-act=pinArtist]');await wait(200)
  await click('#profile');await wait(450)
  // Exercise full real-time updates over more than a minute. No generated listening records.
  for(let [id,seconds] of [['d3',8],['d10',12],['d4',7],['d1',16],['d7',6],['d2',33]]){
   await act('#bar [data-act=queue]');await wait(400)
   await act('#queueRows [data-id="'+id+'"]')
   await p.waitForSelector('body.playing')
   await act('.paneTitle [data-act=dismiss]')
   await p.mouse.move(31,222)
   await wait(seconds*1000)
   console.log(id,await p.locator('#spent').textContent(),await p.locator('#playedCount').textContent())
  }
  await shot('actual-profile')
  const clipping=await p.evaluate(()=>[...document.querySelectorAll('#personalPage .meSections>div')].map(s=>[s.className,s.scrollHeight,s.clientHeight]))
  console.log('sections',clipping)
  await key('Space');await wait(420)
  const acct=await p.evaluate(()=>window.desktop.account())
  console.log('ledger',acct.totals.songs)
  assert.equal(acct.totals.songs.d2.plays,1)
  assert.equal(await p.locator('.topArtist.pinned').count(),1)
  await click('[data-span="30"]');await wait(970);await shot('actual-30')
  assert.equal(await p.locator('.barItem').count(),30)
  console.log('PASS profile over one minute')
 }catch(e){await w.shot('profile-preview-error');throw e}finally{await w.done()}
})().catch(e=>{console.error(e);process.exitCode=1})
