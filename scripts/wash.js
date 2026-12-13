// Downsample before blurring, then keep only a handful of small colour fields.
// Even on a large display switching songs no longer filters multi-megapixel layers.
const fieldCache=new Map()
async function smallField(t){
 if(!t?.cover)return ''
 const key=t.cover+'|'+(t.tile??-1)
 if(fieldCache.has(key))return fieldCache.get(key)
 try{
  const src=new Image();src.src=t.cover
  await src.decode()
  const size=76,canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.imageSmoothingQuality='high'
  ctx.fillStyle=color(t);ctx.fillRect(0,0,size,size)
  const slice=t.tile>=0
  const width=src.naturalWidth/(slice?3:1),height=src.naturalHeight/(slice?3:1)
  const x=slice?width*(t.tile%3):0,y=slice?height*Math.floor(t.tile/3):0
  ctx.filter='saturate(122%) blur(6.2px)'
  ctx.drawImage(src,x,y,width,height,-8,-8,size+16,size+16)
  const result=canvas.toDataURL()
  if(fieldCache.size>=20)fieldCache.delete(fieldCache.keys().next().value)
  fieldCache.set(key,result);return result
 }catch{return ''}
}
function changeBackdrop(t){
 const panel=$('#backdrop'),key=++backgroundKey
 let old=panel.lastElementChild
 const el=document.createElement('div'),moon=t?.id==='d2'
 el.className='wash '+(moon?'moon':'')
 el.style.setProperty('--tone',color(t))
 if(old){
  const before=old.previousElementSibling
  if(before&&old.dissolve&&old.dissolve.currentTime<390){
   old.dissolve.cancel();old.remove();old=before
  }
  for(const prior of Array.from(panel.children))if(prior!==old)prior.remove()
  old.dissolve?.cancel()
 }
 panel.append(el)
 if(old){
  if(expanded&&!mini&&!reduced()&&!document.hidden){
   el.dissolve=el.animate([{opacity:0},{opacity:1}],{duration:720,easing:'ease-in-out'})
   el.dissolve.onfinish=()=>{old.remove();el.dissolve=null}
  }else old.remove()
 }
 document.body.classList.toggle('still',!prefs.artMotion)
 if(!moon){
  if(t?.cover)smallField(t).then(src=>{
   if(key!==backgroundKey||!src)return
   const field=document.createElement('div')
   field.className='colourField';field.style.backgroundImage='url("'+src+'")';el.append(field)
   if(expanded&&!reduced()&&!mini)field.animate([{opacity:0},{opacity:1}],{duration:310,easing:'ease-out'})
  })
  extractColor(t).then(c=>{if(key===backgroundKey)el.style.setProperty('--tone',c)})
 }
}
