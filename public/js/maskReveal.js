// A cover opens like a mask: the hole has a shape, springs open and takes the whole cover with it.
const {PI,sin,cos,min,max,abs,hypot,exp}=Math,TAU=PI*2,N=96
export const shapes={
 circle:()=>1,
 star:a=>.72+.38*cos(5*(a+PI/2))**3,
 flower:a=>.9+.2*cos(6*a),
 ghost:a=>{const x=cos(a),y=sin(a);return y<0?1/Math.sqrt((x/.9)**2+(y/1.15)**2):min(.9/max(abs(x),1e-6),(.9+.07*cos(x*16))/max(y,1e-6))},
 card:a=>min(1.35/max(abs(cos(a)),1e-6),.9/max(abs(sin(a)),1e-6)),
}
export const order=['star','ghost','flower','card','circle']
// `round` turns the shape back into a circle while it grows, so no tip is left covered.
export function outline(shape,x,y,r,round=0){
 const f=shapes[shape]
 let d=''
 for(let i=0;i<N;i++){const a=i/N*TAU,q=r*(f(a)*(1-round)+round);d+=(i?'L':'M')+(x+cos(a)*q).toFixed(1)+' '+(y+sin(a)*q).toFixed(1)}
 return d+'Z'
}
export const hole=(w,h,d)=>`M-9 -9H${w+9}V${h+9}H-9Z`+d
// How far the hole has to grow from (x,y) until the box is gone.
export const reach=(w,h,x,y)=>hypot(max(x,w-x),max(y,h-y))
export function reveal(layer){
 const rim=document.createElementNS('http://www.w3.org/2000/svg','svg'),line=document.createElementNS('http://www.w3.org/2000/svg','path')
 rim.setAttribute('class','maskRim');rim.setAttribute('aria-hidden','true');rim.append(line)
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches
 let el=null,raf=0,mode='',shape='circle',at=[0,0],goal=[0,0],start=0,size=0,last=0
 const bare=()=>{if(el)el.style.clipPath=''}
 function stop(){cancelAnimationFrame(raf);raf=0;mode='';size=0;rim.remove();bare()}
 function frame(now){
  raf=0
  if(!el?.isConnected){stop();return}
  const w=el.offsetWidth,h=el.offsetHeight,dt=min(.04,(now-last)/1000);last=now
  let r,round=0
  if(mode==='open'){
   const t=min(1,(now-start)/620),spring=1-exp(-7*t)*cos(9*t),grow=max(0,(t-.3)/.7)**2.2
   r=size+(min(w,h)*.42-size)*spring+grow*reach(w,h,...at)*1.15;round=grow
   if(t>=1){el.classList.add('gone');stop();return}
  }else{
   const k=1-exp(-dt*14),want=mode==='peek'?max(14,min(46,min(w,h)*.42)):0
   size+=(want-size)*k;at=at.map((v,i)=>v+(goal[i]-v)*k);r=size
   if(mode==='close'&&size<.6){stop();return}
  }
  const d=outline(shape,...at,r,round)
  el.style.clipPath=`path(evenodd,"${hole(w,h,d)}")`
  rim.style.cssText=`left:${el.style.left};top:${el.style.top};width:${el.style.width};height:${el.style.height}`
  line.setAttribute('d',d)
  raf=requestAnimationFrame(frame)
 }
 function run(target,next,point,form){
  if(el!==target)stop()
  el=target;mode=next;if(form)shape=form
  if(point){goal=point;if(!size)at=point}
  layer.append(rim);start=last=performance.now()
  raf||=requestAnimationFrame(frame)
 }
 return{
  open(target,point,form){if(still){target.classList.add('gone');return}run(target,'open',point??[target.offsetWidth/2,target.offsetHeight/2],form)},
  peek(target,point){run(target,'peek',point,'circle')},
  close(){if(mode==='peek')mode='close'},
  reset(target){if(el===target)stop();target?.classList.remove('gone')},
  stop,get peeking(){return mode==='peek'},
 }
}
