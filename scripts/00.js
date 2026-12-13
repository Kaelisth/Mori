// A critically damped step keeps both position and velocity continuous on reversal.
// The analytic solution covers variable refresh rates and long frames without overshoot.
function spring(q, target, dt, speed=16){
 const d=q.x-target, k=q.v+d*speed, a=Math.exp(-speed*dt)
 q.x=target+(d+k*dt)*a
 q.v=(q.v-k*speed*dt)*a
 if(Math.abs(q.x-target)<.00042&&Math.abs(q.v)<.007){q.x=target;q.v=0;return false}
 return true
}
function ease(a,b,x){
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return t*t*(3-2*t)
}
const mixTo=(a,b,t)=>a+(b-a)*t
const tx=(x,y=0)=>'translate3d('+x.toFixed(3)+'rem,'+y.toFixed(3)+'rem,0)'
const setAlpha=(e,x)=>{e.style.opacity=x.toFixed(3)}
const frameStep=(t,last)=>Math.min(.08,Math.max(.001,(t-last)/1000))
