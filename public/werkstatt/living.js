import {local} from './namen.js'
import {imprint} from './edition.js'

export const milestones=[0,10,50,100,500]
export const chapters=local(['Ursprung','Erstes Licht','Sternenpfade','Himmelsgarten','Sonnenkrone'])
export function chapter(hours){return milestones.filter(n=>hours>=n).length-1}
export function livingRoll(seed){
 let x=(seed^0xad12e75b)>>>0
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 return ((x^(x>>>16))>>>0)<4294967
}
export function markMastery(pet,id,review){
 if(!pet?.living||!id||review?.state!=='review'||!(review.s>=21))return false
 const ids=pet.record.stars||[]
 if(ids.includes(id))return false
 pet.record.stars=[...ids,id]
 return true
}
// Coordinates use a fixed-size transparent layer. Each mark depends on its index,
// never on the final count. The original card canvas is never modified.
export function engrave(c,k,hours,count){
 const {key,style}=imprint(k)
 const stage=chapter(hours),pi=Math.PI
 const gold='#f9cd7d',pale='#fff5cb',mint='#87eae1',deep='#261932'
 const ink=style===7||style===3?'#1e193b':'#98693c'
 const rand=i=>{
  let x=(key+Math.imul(i+3,0x9e3779b1))>>>0
  x=Math.imul(x^(x>>>16),0x7feb352d)
  return ((x^(x>>>15))>>>0)/4294967296
 }
 c.save();c.scale(c.canvas.width/400,c.canvas.height/600)
 function line(d,color=gold,w=1,fill=null){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  c.lineWidth=w;c.strokeStyle=color;c.stroke(p)
 }
 function star(x,y,r,col=pale){
  c.save();c.translate(x,y);c.scale(r,r)
  line('M0 -1Q.07 -.06 .68 0Q.06 .09 0 1Q-.06 .09 -.68 0Q-.07 -.06 0 -1Z',col,.07,col)
  c.restore()
 }
 function dot(x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,2*pi);c.fillStyle=color;c.fill()
 }
 function flare(x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col+'99');g.addColorStop(1,col+'00');dot(x,y,r,g)
 }
 function gem(x,y,r,col){
  flare(x,y,r*2,col)
  c.save();c.translate(x,y);c.scale(r,r)
  line('M0 -1.45L.8 0 0 1.45 -.8 0Z',pale,.11,deep)
  line('M0 -1L.5 0 0 1 -.5 0Z',col,.03,col)
  line('M0 -1L0 0 -.5 0Z',pale,.03,pale);c.restore()
 }
 // One permanent bead for each hour, in concentric courses around the edge.
 for(let i=0;i<hours;i++){
  const j=i%250,t=(j*97%250)*8
  const d=15+Math.floor(i/250)%5*4+rand(i)*1.3
  const x=t<400?t:t<1000?400:t<1400?1400-t:0
  const y=t<400?0:t<1000?t-400:t<1400?600:2000-t
  dot(d+x*(1-d/200),d+y*(1-d/300),1+rand(420+i)*.94,i%5?gold:pale)
 }
 if(stage){
  for(const mirror of [0,1])for(const bottom of [0,1]){
   c.save();c.translate(400*mirror,600*bottom);c.scale(mirror?-1:1,bottom?-1:1)
   line('M11 132V42L42 11H129M21 95V51L51 21H94',gold,1.35)
   line('M22 22Q83 24 118 46Q56 28 22 22Q27 68 45 122Q22 88 22 22Z',gold,.8,ink)
   star(28,28,12);star(72,18,6);star(18,73,6)
   if(stage>=2){
    line('M11 134V289M129 11H188M52 20Q80 49 67 81Q49 115 38 62Q34 43 48 36Q92 20 85 60Q77 75 58 54',gold,1.2)
    gem(52,52,9,mint)
    for(let i=0;i<5;i++)star(11,147+i*21,3+i*.7)
   }
   if(stage>=3){
    line('M27 280C74 206 4 175 43 126Q81 96 87 126Q88 150 66 138Q60 126 73 127',gold,1.6)
    for(let i=0;i<8;i++){
     c.save();c.translate(34+8*Math.sin(i*.72),263-i*16);c.rotate(i%2?-1.35:.25)
     line('M0 0Q-6 -17 22 -33Q23 -9 0 0ZM0 0L16 -23',gold,.92,i%2?'#55402c':'#18394c')
     c.restore()
    }
    star(47,124,10);gem(13,259,6,pale)
   }
   if(stage>=4){
    for(let i=0;i<7;i++){
     c.save();c.translate(200,63);c.scale(1-i*.065,1);c.rotate(-i*.096)
     line('M0 0Q-53 15 -132 -31Q-55 1 0 -19Z',gold,1,i%2?'#664026':'#292138')
     line('M-110 -24Q-43 4 -8 -9',pale,.85)
     c.restore()
    }
    line('M2 231Q14 272 46 300H6Z',gold,1.3,deep)
   }
   c.restore()
  }
  for(const y of [43,557]){
   if(stage===4){
    for(let j=0;j<32;j++){
     c.save();c.translate(200,y);c.rotate(j*pi/16)
     line('M0 0V'+(j%4===0?39:28),gold,1.5);c.restore()
    }
    dot(200,y,24,deep);dot(200,y,21,gold);dot(200,y,19,'#432d39')
   }
   gem(200,y,stage*3+4,stage>=3?mint:gold)
  }
  if(stage===4)for(const x of [19,381])gem(x,300,14,mint)
 }
 // Reserve the heart inscription and avoid masking the central illustration.
 let prev
 for(let i=0;i<count;i++){
  let x=51+rand(40000+i*3)*298,y=73+rand(40001+i*3)*454
  if(style===6&&x>85&&x<315&&y>147&&y<430)y=rand(8000+i)>.5?100+rand(i)*36:446+rand(i)*56
  const bright=i%13===0
  if(stage>=2&&prev&&i%4&&Math.hypot(x-prev[0],y-prev[1])<109)
   line('M'+prev.join(' ')+'L'+x+' '+y,'#fae3a06b',.85)
  if(bright&&i<520){flare(x,y,16,mint);star(x,y,6+rand(i)*5)}
  else dot(x,y,(i<500?1:.4)+rand(40002+i*3)*(i<500?1.4:.6),i%4?'#fff5cdcf':mint)
  prev=[x,y]
 }
 c.restore()
}
