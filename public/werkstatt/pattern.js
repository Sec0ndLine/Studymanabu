import {m,local} from './namen.js'
import {t as _t} from '../js/i18n.js'
import {imprint} from './edition.js'
// Pattern edition 2. Everything that makes a card unique is fixed before the card
// enters the album. Edition 1 cards keep their artwork and have no variant.
export const overprints=local(['Höhenlinien','Kristall','Schuppen','Damast','Wellen','Halbton','Tigerstreifen','Spinnennetz','Zellen','Strahlen'])
// name, then offset, amplitude, frequency and phase of a cosine palette
export const finishes=[
 ['Nordlicht',[.35,.6,.6],[.35,.4,.35],[1,1,1],[.55,.2,.35]],
 ['Glut',[.6,.35,.25],[.45,.35,.25],[1,1,1],[0,.12,.25]],
 ['Saphir',[.25,.4,.7],[.25,.35,.3],[1,1,1],[.6,.5,.4]],
 ['Rubin',[.6,.2,.35],[.4,.2,.3],[1,1,1],[0,.15,.3]],
 ['Smaragd',[.25,.6,.4],[.25,.35,.3],[1,1,1],[.5,.3,.4]],
 ['Schwarze Perle',[.35,.3,.45],[.35,.3,.4],[1,1,1],[.8,.6,.45]],
 ['Sonnengold',[.7,.52,.25],[.3,.3,.25],[1,1,1],[0,.05,.15]],
 ['Regenbogen',[.55,.55,.55],[.45,.45,.45],[1,1,1],[0,.33,.67]],
 ['Pfirsichblüte',[.75,.55,.6],[.25,.3,.25],[1,1,1],[0,.2,.4]],
 ['Tiefsee',[.2,.45,.55],[.2,.4,.35],[1,1,1],[.4,.25,.1]],
 ['Amethyst',[.5,.3,.7],[.35,.25,.3],[1,1,1],[.1,.4,.9]],
 ['Säure',[.55,.65,.25],[.4,.35,.25],[1,1,1],[.1,.9,.5]],
]
function mix(x){
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 return (x^(x>>>16))>>>0
}
export function variant(print){
 if(print?.v!==2)return null
 let n=mix(print.key^Math.imul((print.salt||0)+1,0x9e3779b1))
 const number=n%100000
 const rand=()=>{n=(n+0x6d2b79f5)>>>0;return mix(n)/4294967296}
 const pick=m=>Math.floor(rand()*m)
 const free=print.style===2||print.style===3||print.style===7,fixed=print.style===6
 return {
  number,kind:pick(overprints.length),finish:pick(finishes.length),
  hue:rand(),angle:rand()*Math.PI,scale:.65+rand()*1.5,warp:rand(),
  // The heart card carries text, so its illustration stays upright.
  turn:fixed?0:free?rand()*Math.PI*2:(rand()-.5)*.8,
  zoom:fixed?1:free?.7+rand()*.8:.85+rand()*.4,
  shift:fixed?[0,0]:[(rand()-.5)*(free?.8:.16),(rand()-.5)*(free?.8:.16)],
  seed:[rand()*40,rand()*40],blend:(.45+rand()*.5)*(fixed?.4:1),tone:rand()*.8,
 }
}
const turnGap=(a,b)=>{const d=Math.abs(a-b);return Math.min(d,1-d)}
export function similar(a,b){
 if(a.v!==2||b.v!==2)return false
 const x=variant(a),y=variant(b)
 if(x.number===y.number)return true
 return a.style===b.style&&x.kind===y.kind&&x.finish===y.finish&&turnGap(x.hue,y.hue)<.12&&Math.abs(x.scale-y.scale)<.3
}
// Choose the pattern for a card that has not been drawn yet.
export function press(pet,others){
 const print=imprint(pet)
 print.v=2;print.salt=0
 const prints=others.map(k=>k.print).filter(Boolean)
 while(print.salt<5000&&prints.some(p=>similar(p,print)))print.salt++
 return print
}
export function patternName(print){
 const v=variant(print)
 return v?overprints[v.kind]+' · '+m(finishes[v.finish][0])+_t(' · Nr. ')+String(v.number).padStart(5,'0'):''
}
/** Rarity decides the surface: matte, mirror, then holo. Colours move from "Selten" upwards. */
export function surface(rank,style){
 const prism=style===3||style===7
 return {colours:rank>=2,holo:rank>=3||prism&&rank>=2,gloss:prism?1:rank>=2?.6+.1*Math.min(4,rank-2):0}
}
export const surfaceName=(rank,style)=>{const s=surface(rank,style);return m(s.holo?'Holo':s.gloss?'Spiegelnd':'Matt')}
