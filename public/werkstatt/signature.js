import {imprint} from './edition.js'
export const HOUR=3600000
export const signed=k=>k.record?.ms>=1000*HOUR
export function trackField(k,id,elapsed){
 const ms=Math.round(elapsed)
 if(!id||ms<=0)return
 const fields=k.record.fields??=[]
 let f=fields.find(v=>v.id===id)
 if(!f){f={id,ms:0};fields.push(f)}
 f.ms+=ms
}
export function fieldsOf(k){
 const fields=(k.record.fields||[]).map(f=>({...f}))
 const old=k.record.ms-fields.reduce((sum,f)=>sum+f.ms,0)
 if(old>0)fields.push({id:'~legacy',ms:old})
 return fields
}
export function fieldColor(id){
 if(id==='~legacy')return '#d1d2e0'
 if(id==='~jp')return '#ffa58b'
 if(id==='~math')return '#7deeff'
 if(id==='~bio')return '#89f5b0'
 if(id==='~history')return '#d3a6ff'
 return 'hsl('+(hash(id)%360)+' 92% 78%)'
}
function hash(s){
 let h=2166136261
 for(const ch of s)h=Math.imul(h^ch.codePointAt(0),16777619)
 return h>>>0
}
// Keep each field in a stable sector. Additional fields occupy successive rings.
export function sky(k){
 if(!signed(k))return []
 const seed=imprint(k).key
 return fieldsOf(k).map(({id,ms},i)=>{
  let state=(hash(id)^seed)>>>0
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const hours=ms/HOUR,energy=Math.sqrt(hours/(hours+285))
  const sector=id==="~legacy"?11:i
  const angle=sector%4*Math.PI/2-Math.PI*.75+Math.floor(sector/4)*2.39996
  const x=200+cos(angle)*(114+rand()*12),y=300+sin(angle)*(204+rand()*29)
  const r=(18+energy*80)*(i<4?1:.52)
  const points=[[x,y]],edges=[]
  const arms=3+Math.floor(rand()*3),base=rand()*6.28
  const count=3+Math.floor(energy*17)
  const phase=Array.from({length:arms},(_,j)=>base+6.283*j/arms+rand()*.65)
  for(let j=0;j<count;j++){
   const a=j%arms,turn=phase[a]+.65*(rand()-.5)
   const d=(.25+Math.floor(j/arms)*.185+rand()*.12)*r
   const X=Math.min(355,Math.max(45,x+cos(turn)*d))
   const Y=Math.min(504,Math.max(96,y+sin(turn)*d*1.22))
   points.push([X,Y]);edges.push([j<arms?0:j+1-arms,j+1])
  }
  return {id,points,edges,energy,color:fieldColor(id),ms}
 }).filter(f=>f.ms>0)
}
const {sin,cos}=Math
export function signSky(c,k){
 if(!signed(k))return
 c.save();c.scale(c.canvas.width/400,c.canvas.height/600)
 const path=(points,color,w)=>{
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function flare(x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 function star(x,y,r,color){
  flare(x,y,r*2.7,color)
  c.save();c.translate(x,y);c.scale(r,r)
  c.fillStyle='#fffee9';c.fill(new Path2D('M0 -1.6 Q.07 -.06 1.2 0 Q.06 .09 0 1.6 Q-.06 .09 -1.2 0 Q-.08 -.08 0 -1.6'))
  c.restore()
 }
 for(const field of sky(k)){
  const {points,edges,energy,color}=field,[x,y]=points[0]
  flare(x,y,70+energy*50,'rgba(6,9,35,.89)')
  c.save();c.globalAlpha=.22;flare(x,y,45+energy*48,color);c.restore()
  path([[x,y],[200,300]],'#ffe0a872',1)
  for(const [a,b] of edges){
   path([points[a],points[b]],'#050918bb',3)
   path([points[a],points[b]],color,1+energy)
  }
  for(const [j,[X,Y]] of points.entries())star(X,Y,j===0?6+energy*7:j%4?1.4+energy*1.7:3+energy*2,color)
 }
 c.save();c.translate(200,300)
 for(let i=0;i<12;i++){
  c.rotate(Math.PI/6)
  path([[-5,-20],[0,-(i%3?34:49)],[5,-20]],'#ffda8d',1.4)
 }
 c.beginPath();c.arc(0,0,20,0,Math.PI*2);c.fillStyle='#14142e';c.fill()
 c.lineWidth=1.5;c.strokeStyle='#ffebae';c.stroke()
 star(0,0,11,'#ffd56d')
 c.restore();c.restore()
}
