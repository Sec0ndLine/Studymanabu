// Ein Buch mit Deckeln und biegsamen Seiten, räumlich gerechnet und als flache SVG-Formen gezeichnet.
// Eigene Achsen des Buchs: z läuft am Rücken entlang, y zeigt bei aufgeschlagenem Buch nach oben.
const NS='http://www.w3.org/2000/svg'
const rad=d=>d*Math.PI/180
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const smooth=x=>(x=clamp(x),x*x*(3-2*x))
export const LEAVES=13
const W=80,H=104,HALF=7.5,PAGE=76,STEPS=12

/** Drehung: erst um den Rücken (roll), dann nach vorn kippen (tip) samt Blick von oben (look), zuletzt in der Bildebene (spin). */
export function turn({roll=0,tip=0,spin=0,look=0}){
 const a=rad(roll),b=rad(tip+look),c=rad(spin)
 return([x,y,z])=>{
  const x1=x*Math.cos(a)-y*Math.sin(a),y1=x*Math.sin(a)+y*Math.cos(a)
  const y2=y1*Math.cos(b)-z*Math.sin(b),z2=y1*Math.sin(b)+z*Math.cos(b)
  return[x1*Math.cos(c)-y2*Math.sin(c),x1*Math.sin(c)+y2*Math.cos(c),z2]
 }
}
/** Verlauf einer Seite im Querschnitt: steigt am Rücken auf und legt sich dann in ihre Richtung. */
export function leafCurve(x0,angle,rise,curl,length=PAGE){
 const out=[[x0,0]]
 let x=x0,y=0
 const step=length/STEPS
 for(let i=0;i<STEPS;i++){
  const s=(i+.5)*step
  const a=rad(angle)*smooth(s/(6+rise*2.6))+rad(curl)*Math.sin(Math.PI*s/length)
  x+=Math.sin(a)*step;y+=Math.cos(a)*step
  out.push([x,y])
 }
 return out
}
const tone=(a,b,k)=>'#'+[0,1,2].map(i=>Math.round(a[i]+(b[i]-a[i])*k).toString(16).padStart(2,'0')).join('')
const LIGHT=[255,250,236],DARK=[232,205,165],COVER=[146,62,74],COVER_DARK=[104,38,52]

/**
 * Alle Flächen des Buchs von hinten nach vorn.
 * left/right: Öffnung der Deckel in Grad (0 geschlossen, 90 flach), leaves: Winkel jeder Seite, curls: Biegung.
 */
export function faces({left,right,leaves,curls,view,scale=1}){
 const put=p=>{const[x,y,z]=view(p),k=scale*900/(900-z);return[x*k,-y*k]}
 // Blickrichtung in den Achsen des Buchs
 const o=view([0,0,0]),axis=p=>view(p).map((v,i)=>v-o[i])
 const cam=[axis([1,0,0])[2],axis([0,1,0])[2],axis([0,0,1])[2]]
 const psi=Math.atan2(cam[0],cam[1])*180/Math.PI
 const away=a=>Math.abs(((a-psi)%360+540)%360-180)
 const path=(pts,close=true)=>'M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')+(close?'Z':'')
 const band=(curve,z)=>path([...curve.map(([x,y])=>put([x,y,z])),...[...curve].reverse().map(([x,y])=>put([x,y,-z]))])
 const light=a=>{ // Fläche mit Richtung a: wie stark zeigt sie zum Licht links oben?
  const n=axis([Math.cos(rad(a)),-Math.sin(rad(a)),0]),l=n[0]*-.35+n[1]*.8+n[2]*.5
  return clamp(Math.abs(l))
 }
 const parts=[]
 const cover=(side,angle)=>{
  const x=side*HALF,a=rad(side*angle),end=[x+Math.sin(a)*W,Math.cos(a)*W]
  // Deckel mit etwas Stärke
  const n=[Math.cos(a)*side*2.6,-Math.sin(a)*side*2.6]
  const inner=[[x,0],end],outer=[[x+n[0],n[1]],[end[0]+n[0],end[1]+n[1]]]
  const seesOuter=n[0]*cam[0]+n[1]*cam[1]>0
  const fill=tone(COVER_DARK,COVER,light(side*angle))
  const near=cam[2]>0?H/2:-H/2
  const list=[{d:band(seesOuter?inner:outer,H/2),fill,ink:1}]
  list.push({d:path([inner[0],inner[1],outer[1],outer[0]].map(([x,y])=>put([x,y,near]))),fill:'#6b2636',ink:1})
  list.push({d:band(seesOuter?outer:inner,H/2),fill,ink:1})
  if(seesOuter){ // goldener Rahmen auf dem Einband
   const at=(s,z)=>put([x+n[0]+Math.sin(a)*s,n[1]+Math.cos(a)*s,z])
   list.push({d:path([at(9,-H/2+9),at(W-9,-H/2+9),at(W-9,H/2-9),at(9,H/2-9)]),line:'#e0ad62',w:1.3})
  }
  parts.push({far:away(side*angle),list})
 }
 cover(-1,left);cover(1,right)
 const curves=leaves.map((a,i)=>{
  const u=i/(LEAVES-1)*2-1
  return leafCurve(u*(HALF-1),a,(1-Math.abs(u))*HALF+.4,curls?.[i]||0)
 })
 const z=H/2-3,near=cam[2]>0?z:-z
 curves.forEach((c,i)=>{
  const list=[{d:band(c,z),fill:tone(DARK,LIGHT,(.68+.32*light(leaves[i]))),ink:.7}]
  // Textzeilen, wo eine Seite offen liegt
  const open=d=>i+d<0||i+d>=LEAVES||Math.abs(leaves[i+d]-leaves[i])>14
  if(open(leaves[i]<0?1:-1)&&Math.abs(leaves[i])>30)for(let k=0;k<6;k++){
   const at=-z+14+k*13
   list.push({d:path(c.slice(3,k===5?7:11).map(([x,y])=>put([x,y,at])),false),line:'#bd8f74',w:.9})
  }
  parts.push({far:away(leaves[i]),list})
 })
 parts.sort((a,b)=>b.far-a.far)
 // Schnittkanten: dicht liegende Seiten schließen sich zu einem Block
 const ends=[],fore=[]
 for(let i=0;i<LEAVES-1;i++){
  const a=curves[i],b=curves[i+1]
  if(Math.hypot(a[STEPS][0]-b[STEPS][0],a[STEPS][1]-b[STEPS][1])>8)continue
  ends.push({d:path([...a,...[...b].reverse()].map(([x,y])=>put([x,y,near]))),fill:i%2?'#f1dcb8':'#e5c99d'})
  const p=a[STEPS],q=b[STEPS]
  if(p[0]*cam[0]+p[1]*cam[1]>0)fore.push({d:path([put([...p,z]),put([...q,z]),put([...q,-z]),put([...p,-z])]),fill:i%2?'#f1dcb8':'#e5c99d'})
 }
 const spine={d:path([put([-HALF-2,-1.5,H/2]),put([HALF+2,-1.5,H/2]),put([HALF+2,-1.5,-H/2]),put([-HALF-2,-1.5,-H/2])]),fill:'#812d42',ink:1}
 const bands=[-.32,-.24,.3].map(k=>({d:path([put([-HALF-2,-1.6,H*k]),put([HALF+2,-1.6,H*k])],false),line:'#e0ad62',w:1.6}))
 const inside=parts.flatMap(p=>p.list)
 // Kopf- und Fußschnitt liegen immer vor den Seiten, der Rücken je nach Blick ganz hinten oder ganz vorn
 return cam[1]>0?[spine,...inside,...fore,...ends]:[...inside,...fore,...ends,spine,...bands]
}
/** Zeichnet die Flächen in eine Gruppe und verwendet vorhandene Pfade weiter. */
export function paint(group,list){
 while(group.childNodes.length<list.length)group.append(document.createElementNS(NS,'path'))
 ;[...group.childNodes].forEach((el,i)=>{
  const f=list[i]
  if(!f)return el.setAttribute('d','')
  el.setAttribute('d',f.d)
  el.setAttribute('fill',f.fill||'none')
  el.setAttribute('stroke',f.line||(f.ink?'#5b2531':'none'))
  el.setAttribute('stroke-width',f.w||f.ink||0)
 })
}
