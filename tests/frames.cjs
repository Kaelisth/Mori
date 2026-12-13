const {launch,assert,fs}=require('./harness.cjs')
;(async()=>{
 const {app,p,wait,click,key,shot,act,done}=await launch()
 const id=process.argv[2]||'img'
 try{
  await wait(300);await p.mouse.move(50,300)
  await p.evaluate(()=>{
   const now=performance.now()
   window.frozen=now
   let seq=1
   const q=new Map()
   window.requestAnimationFrame=f=>{q.set(++seq,f);return seq}
   window.cancelAnimationFrame=i=>q.delete(i)
   performance.now=()=>window.frozen
   window.step=n=>{
    const target=window.frozen+n
    while(window.frozen<target){
     const queue=[...q.values()];q.clear()
     window.frozen=Math.min(window.frozen+16,target)
     queue.forEach(f=>f(window.frozen))
    }
   }
   window.issue=k=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}))
  })
  async function frames(cmd,ims,tag){
   await p.evaluate(k=>issue(k),cmd)
   let time=0
   for(let ms of ims){
    await p.evaluate(t=>step(t),ms-time)
    await shot(id+tag+ms);time=ms
   }
   await p.evaluate(()=>step(900))
  }
  await frames('ArrowRight',[32,64,96,128,160,210,300,500],'S')
  await frames('Enter',[32,64,96,128,160,210,300,500],'P')
 }finally{await done()}
})().catch(e=>{console.error(e);process.exitCode=1})
