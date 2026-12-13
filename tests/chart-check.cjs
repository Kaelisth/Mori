const {launch,assert,fs,path}=require('./harness.cjs')
const profile=path.resolve('testprofiles/chart-'+Date.now())
fs.mkdirSync(profile,{recursive:true})
const start=new Date()
const make=(dd)=>[dd.getFullYear(),String(dd.getMonth()+1).padStart(2,'0'),String(dd.getDate()).padStart(2,'0')].join('-')
let days={},sum=0
for(let i=31;i>=0;i--){
 const date=new Date(start.getFullYear(),start.getMonth(),start.getDate()-i,12)
 const demo=(i===12?0:(i*i%181+20))*60000, own=(i%4)*60000; days[make(date)]={demo,own}
 sum+=demo+own
}
const n1='花'.repeat(24),n2='风'.repeat(18),n3='海'.repeat(88)
fs.writeFileSync(path.join(profile,'personal.json'),JSON.stringify({name:n1,status:n2,signature:n3,accent:3}))
let songs={}
for(let i=0;i<12;i++)songs['d'+i]={ms:(i+1)*480000,plays:i,last:Date.now()}
fs.writeFileSync(path.join(profile,'listening.json'),JSON.stringify({days,songs}))
;(async()=>{
const {p,done,wait,resize,click,shot}=await launch({profile,size:[945,559],build:process.argv[2]})
try{
 await click('#profile');await wait(850)
 assert.equal(await p.locator('.barItem').count(),7)
 const nums=await p.locator('.meNumbers strong').allInnerTexts();console.log('numbers',nums)
 assert.equal(nums[0],Math.floor(sum/3600000)+' 小时 '+Math.floor(sum%3600000/60000)+' 分钟')
 assert.equal(+nums[1],12);assert.equal(+nums[2],31)
 const percentages=await p.locator('.styleName small').allInnerTexts()
 assert.equal(percentages.reduce((s,q)=>s+parseInt(q),0),100)
 for(const n of [30,7,30]){
  await click('[data-span="'+n+'"]')
  await wait(920)
  const bars=await p.locator('.barItem').evaluateAll(list=>list.map(el=>[el.ariaLabel,el.dataset.caption,+el.querySelector('i').style.getPropertyValue('--fraction')]))
  assert.equal(bars.length,n)
  const expected=Object.entries(days).slice(-n)
  const exact=bars.map(([label,caption,value],i)=>{assert.equal(label.split(' ')[0],expected[i][0]);const v=expected[i][1];return [v.own+v.demo,value]})
  for(let j=1;j<bars.length;j++){
   if(exact[j][0]>exact[j-1][0])assert.ok(exact[j][1]>exact[j-1][1])
   if(exact[j][0]<exact[j-1][0])assert.ok(exact[j][1]<exact[j-1][1])
  }
  await p.locator('.barItem').nth(2).hover();await wait(300)
  assert.equal(await p.locator('#dayValue').innerText(),bars[2][1])
  await p.mouse.move(2,2)
  console.log('validated',n,bars[0],bars.at(-1))
 }
 for(const size of [[945,559],[820,508],[1151,845],[1620,900],[960,1010]]){
  await resize(...size);await wait(450)
  const geo=await p.evaluate(()=>['.identity','.personText','.meNumbers','.plotGroup','.heading','#mePlot','#topArtists','#dayValue','.period'].map(s=>{const el=document.querySelector(s);const r=el.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),el.scrollWidth-el.clientWidth]}))
  console.log(size,geo.map(a=>a[2]),geo[1][1],geo[2][0],geo[7][1],geo[8][0])
  assert.ok(geo[1][1]<geo[2][0]&&geo[7][1]<geo[8][0])
  if(size[0]==820||size[0]===960)await shot('chart-'+size[0])
 }
 console.log('PASS chart')
}finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
