const {launch,assert,fs}=require('./harness.cjs')
const snap=r=>Math.round(r*100)/100
;(async()=>{
 const log=process.argv[2]||'motion',target=process.argv[3]||'app'
 const {app,p,wait,click,key,shot,act,user,done}=await launch({build:target})
 const data={}
 try{
  await wait(500)
  await p.mouse.move(59,311)
  const run=(kind,marks,ms=null)=>p.evaluate(async ([kind,marks,ms])=>{
   const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s))
   const at=()=>new Promise(r=>requestAnimationFrame(r)),snap=r=>Math.round(r*1000)/1000
   const rect=s=>(typeof s==='string'?$(s):s)?.getBoundingClientRect()
   const alpha=s=>+(getComputedStyle(typeof s==='string'?$(s):s).opacity)
   const key=k=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}))
   const rec=[]
   const r=t=>{
    const a={t:snap(t)}
    if(kind==='shelf'){
     let books=$$('.record').sort((a,b)=>+a.dataset.idx-b.dataset.idx)
     a.books=books.map(b=>{
      const s=rect(b),cover=rect(b.querySelector('.cover'))
      return [+b.dataset.idx,s.x,s.y,s.width,s.height,cover.x,cover.y,cover.width,alpha(b.querySelector('.face')),alpha(b.querySelector('.spine')),cover.height].map(snap)
     })
     a.active=+$('.record.open')?.dataset.idx
     a.gaps=a.books.slice(1).map((b,i)=>snap(b[1]-a.books[i][1]-a.books[i][3]))
     a.sum=snap(a.books.map(b=>b[3]).reduce((a,b)=>a+b))
     a.arrow=rect('#timeline b')?.x
     a.busy=$('#shelf').classList.contains('moving')
    }else if(kind==='player'){
     let fly=$('.flight'),hero=rect('.heroArt'),thumb=rect('#bar .thumb'),big=document.body.classList.contains('expanded')
     let c=fly?rect(fly):big?hero:thumb
     Object.assign(a,{x:snap(c.x),y:snap(c.y),w:snap(c.width),big,flight:$$('.flight').length,opacity:snap(alpha('#expanded')),library:snap(alpha('#library')),intended:+($('#expanded').style.opacity||big),word:snap(alpha('#words')),overlay:snap(alpha('#handle')),visible:getComputedStyle(document.querySelector('.heroArt')).visibility})
     a.anim=$('#expanded').getAnimations().map(a=>a.transitionProperty)
    }else{
     a.line=+$('.line.focus')?.dataset.line
     a.rows=$$('.line').map(el=>{let r=rect(el),b=rect(el.firstChild);return [+el.dataset.line,r.y,r.height,b.y,b.height,alpha(el.firstChild)].map(snap)}).sort((a,b)=>a[0]-b[0])
     a.gaps=a.rows.slice(1).map((b,i)=>snap(b[3]-a.rows[i][3]-a.rows[i][4]))
     a.active=a.rows.find(b=>b[0]===a.line)
     a.busy=$('#verse').classList.contains('settling')
    }
    rec.push(a)
   }
   const t0=await at()
   let t=t0
   do{
    r(t-t0)
    while(marks.length&&marks[0][0]<=t-t0){
     let [when,cmd]=marks.shift()
     if(cmd[0]===':'||cmd[0]==='.')$(cmd.slice(1)).click()
     else if(cmd.startsWith('@')){
       const e=$('#hero input');e.value=cmd.slice(1)
       for(const type of ['input','change'])e.dispatchEvent(new Event(type,{bubbles:true}))
     }else key(cmd)
    }
    t=await at()
   }while(t-t0<ms)
   r(t-t0)
   return rec
  },[kind,marks,ms||marks.at(-1)[0]+1000])
  const gather=async (tag,kind,marks,ms)=>{
    const a=data[tag]=await run(kind,marks,ms)
    const st=a[0],end=a.at(-1),n=a.length
    const dt=a.slice(1).map((b,i)=>b.t-a[i].t).sort((a,b)=>a-b)
    console.log(tag,n,'frames',Math.round((n-1)*1e3/end.t*10)/10,'fps','median/p95/max',...[.5,.95,.9999].map(q=>snap(dt[Math.floor(dt.length*q)])))
    if(kind==='shelf'){
      console.log('min gap',Math.min(...a.flatMap(q=>q.gaps)),'end',end.active,'motion ended',!end.busy,'range',Math.min(...a.map(v=>v.sum)),Math.max(...a.map(v=>v.sum)))
      const cuts=a.flatMap(q=>q.books.map(b=>Math.min(b[5]-b[1],b[6]-b[2],b[3]-(b[5]-b[1]+b[7]),b[4]-(b[6]-b[2]+b[10]))))
      console.log('min margin',snap(Math.min(...cuts)))
    } else if(kind==='player'){
      console.log('opacity lag',snap(Math.max(...a.map(b=>Math.abs(b.opacity-b.intended)))),'flights',Math.max(...a.map(b=>b.flight)),'final',end.big,end.flight,end.visible,'pos',end.x,end.y,end.w,'CSS',a.find(v=>v.anim.length)?.anim)
    } else console.log('min gap',Math.min(...a.flatMap(q=>q.gaps)), 'cursor',st.line,end.line,end.active?.[1],end.busy)
    fs.writeFileSync('logs/'+log+'.json',JSON.stringify(data))
    if(kind==='shelf'){
      assert.ok(a.every(v=>v.gaps.every(g=>g>=0)),'专辑书脊重叠')
      assert.equal(end.busy,false)
    }else if(kind==='player'){
      assert.ok(a.every(v=>v.flight<=1),'画面出现了重复的封面')
      assert.equal(end.flight,0)
      assert.equal(end.big,tag!=='exit')
    }else{
      assert.ok(a.every(v=>v.gaps.every(g=>g>=0)),'歌词重叠')
      assert.notEqual(st.line,end.line)
      assert.equal(end.busy,false)
    }
    return a
  }
  await gather('select','shelf',[[0,'ArrowRight']])
  await gather('flick','shelf',[[0,'ArrowRight'],[72,'ArrowRight'],[125,'ArrowRight'],[173,'ArrowLeft'],[217,'ArrowLeft'],[295,'ArrowRight'],[355,'ArrowLeft'],[410,'ArrowLeft']])
  await gather('jump','shelf',[[0,'End'],[115,'Home'],[280,'ArrowRight']])
  await gather('enter','player',[[0,'Enter']])
  await gather('exit','player',[[0,'Escape']])
  await gather('bounce','player',[[0,'Enter'],[113,'Escape'],[198,'Enter'],[300,'Escape'],[392,'Enter']])
  await gather('lyric','lyrics',[[0,':.line[data-line="1"]']])
  await key('Space');await wait(400)
  await gather('seek','lyrics',[[0,'@3000'],[151,'@7600'],[255,'@7450'],[322,'@7050'],[463,'@6620'],[534,'@6479'],[762,'@6230']])
  await key('Escape');await wait(850);await shot(log+'-after')
 }finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
