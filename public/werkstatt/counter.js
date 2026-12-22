// Rolling EP counter. A gain is split at every level so the bar fills, bursts and starts again.
import {h} from '../js/ui.js'
import {t,T} from '../js/i18n.js'
const {PI,sin,cos,min,max,floor,round,exp,sqrt}=Math
const span=(t,a,b)=>min(1,max(0,(t-a)/(b-a)))
const out=x=>1-(1-x)**3
export function split(from,to,start=0){
 const legs=[]
 let a=from,t=start
 while(a<to){
  const b=min(to,(floor(a/100)+1)*100),full=b%100===0
  const end=t+(full?360:560)*(.45+.55*sqrt((b-a)/100))+120
  legs.push({a,b,start:t,end,full})
  t=end+(full?300:0)
  a=b
 }
 return legs
}
// Odometer: a wheel only turns while the wheel to its right passes from nine to zero.
export function wheels(value,count){
 let shown=false
 return Array.from({length:count},(_,i)=>{
  const s=10**(count-1-i),part=value/s%1,roll=s===1?part:span(part,1-1/s,1),whole=floor(value/s)
  shown||=whole>0||i===count-1
  return{digit:shown?whole%10:null,next:(whole%10+1)%10,roll}
 })
}
const digits=count=>h('span',{class:'epDigits','aria-hidden':'true'},...Array.from({length:count},()=>h('i',{},h('span'),h('span'))))
function turn(el,value){
 wheels(value,el.children.length).forEach(({digit,next,roll},i)=>{
  const wheel=el.children[i],[a,b]=wheel.children
  wheel.hidden=digit===null&&!roll
  a.textContent=digit??'';b.textContent=next
  a.style.transform='translateY('+-roll*110+'%)'
  b.style.transform='translateY('+(1-roll)*110+'%)'
  b.style.opacity=roll?1:0
 })
}
// `art` is markup or an element. With `art` the counter becomes the large ring around the Mini, otherwise one line with a bar.
export function counter(value,{art,still=matchMedia('(prefers-reduced-motion:reduce)').matches}={}){
 const svg='<svg viewBox="0 0 330 330" aria-hidden="true"><circle class="epTrack" cx="165" cy="165" r="150"/><circle class="epArc" cx="165" cy="165" r="150" transform="rotate(-90 165 165)"/><circle class="epWave" cx="165" cy="165" r="150"/><circle class="epWave" cx="165" cy="165" r="150"/></svg>'
 const lv=digits(3),ep=digits(5),bar=h('i'),gain=h('b',{class:'epGain','aria-hidden':'true'}),words=h('span',{class:'epWords'})
 const ring=art&&h('div',{class:'epRing',html:svg},typeof art==='string'?h('div',{class:'epArt',html:art}):h('div',{class:'epArt'},art),h('div',{class:'epLevel'},h('small',{},'LEVEL'),lv))
 const el=h('div',{class:'epCounter'+(art?' epBig':'')},...(art
  ?[ring,h('div',{class:'epSum'},ep,h('small',{},t('EP')),gain)]
  :[h('div',{class:'epLine'},h('small',{},'Lv.'),lv,gain),h('div',{class:'epBar'},bar),h('div',{class:'epLine epTotal'},ep,h('small',{},t('EP')))]),words)
 const arc=ring?.querySelector('.epArc'),waves=ring?[...ring.querySelectorAll('.epWave')]:[],L=2*PI*150
 let goal=value,shown=value,legs=[],up=-1e9,gained=-1e9,raf=0
 function paint(now){
  const u=now-up,level=1+floor(shown/100),full=u<300&&shown%100<1,z=full?1:shown%100/100
  turn(lv,u<420?level-1+out(span(u,40,420)):level);turn(ep,shown)
  const glow=round(100*(1-span(u,60,700)))
  el.style.setProperty('--epGlow',(u<700?glow:0)+'%')
  if(arc)arc.style.strokeDasharray=max(.001,z*L)+' '+L
  bar.style.width=z*100+'%'
  waves.forEach((w,i)=>{const q=span(u,i*90,620+i*160);w.style.opacity=q&&q<1?(1-q)*.9:0;w.style.transform='scale('+(1+out(q)*(.35+.2*i))+')'})
  const s=u<900?exp(-u/130):0,hop=u<700?sin(span(u,90,470)*PI)*9:0
  if(ring){
   ring.style.transform=s?`translate(${sin(u/17)*8*s}px,${cos(u/13)*6*s}px) scale(${1+.06*s})`:''
   ring.children[1].style.transform=hop?`translateY(${-hop}%)`:''
  }
  lv.style.transform=u<900?'scale('+(1+.35*exp(-u/170))+')':''
  const g=span(now,gained,gained+1500);gain.style.opacity=g<1?min(1,(1-g)*2.5):0;gain.style.translate='0 '+-out(g)*9+'px'
 }
 function frame(now){
  raf=0
  if(!el.isConnected){settle();return}
  while(legs.length&&now>=legs[0].start){
   const leg=legs[0],p=span(now,leg.start,leg.end)
   shown=leg.a+(leg.b-leg.a)*(leg.full?p**1.4:out(p))
   if(p<1)break
   shown=leg.b;if(leg.full)up=leg.end
   legs.shift()
  }
  paint(now)
  if(legs.length||now-up<950||now-gained<1500)raf=requestAnimationFrame(frame)
 }
 const say=()=>words.textContent=T`Level ${1+floor(goal/100)}, ${goal} EP`
 function settle(){cancelAnimationFrame(raf);raf=0;legs=[];shown=goal;up=gained=-1e9;paint(0)}
 settle();say()
 return{el,get value(){return goal},
  // `quiet` only fills the ring: nothing was earned just now.
  to(next,wait=0,quiet=false){
   if(next===goal)return
   const plus=next-goal;goal=next;say()
   if(plus<0||still)return settle()
   const now=performance.now()
   if(!quiet){gain.textContent='+'+plus;gained=now+wait}
   legs.push(...split(goal-plus,goal,max(now+wait,legs.at(-1)?.end??0)))
   raf||=requestAnimationFrame(frame)
  },
  stop:settle}
}
