const {launch,assert,path,fs}=require('./harness.cjs')
;(async()=>{
 const w=Number(process.argv[2])||945,h=Number(process.argv[3])||559,profile=process.argv[4]||'cmp',scale=Number(process.argv[6])||1
 const {app,p,done,wait,key,act,click,shot}=await launch({size:[w,h],build:process.argv[5]||'app',scale})
 async function jump(s,len,el='#bar'){
  await p.locator(el+' [data-range=seek]').evaluate((e,{s,len})=>{e.value=Math.round(s*10000/len)
  for(let type of ['input','change'])e.dispatchEvent(new Event(type,{bubbles:true}))
  },{s,len})
 }
 const brief=async(name,selectors)=>{
  await p.mouse.move(2,80)
  console.log(name,await p.evaluate(sel=>{
   const $=s=>document.querySelector(s)
   const rect=s=>{const r=$(s)?.getBoundingClientRect();return r?[r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10):[]}
   return [innerWidth,innerHeight,document.title,$('#bar .elapsed').textContent,$('#bar .remaining').textContent,document.body.className,...sel.map(rect)]
  },selectors))
  await shot(profile+'-'+name+w)
 }
 const song=async id=>{
  await key('q');await wait(450);await act('#queueRows .row[data-id='+id+']');await key('Escape')
  await p.waitForFunction(()=>document.body.classList.contains('playing'));await wait(300);await key('Space')
  await wait(550)
 }
 try{
   await wait(480)
   await song('d10');await key('l')
   await jump(137.1,221.08)
   await wait(420)
   await key('Space');await wait(180)
   await brief('Albums',['.record.open','.open .cover','.open .albumName','.albumActions button','#timeline b','#bar','#bar .thumb','.navIcons','.tabs'])
   await key('Space');await song('d2')
   await key('Enter');await wait(930)
   await act('#hero [data-act=loud]');await act('#hero [data-act=shuffle]')
   await wait(1730)
   await jump(13.09,300.08,'#hero')
   await wait(200);await key('Space');await wait(180)
   await brief('Player',['.heroArt','.meta','#hero .trackSeek','#hero .transport','#hero .vslide','.focus strong','.focus span','.focus small','#tools','#viewModes'])
   await wait(3250)
   await brief('Scroll',['.focus strong','.focus span','.focus small'])
 }finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
