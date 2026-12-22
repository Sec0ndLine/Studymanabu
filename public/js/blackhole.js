// Das Schwarze Loch über dem Buch: Sternschwarm, Akkretionsscheibe und Schriftzeichen, die hineinfallen.
// Alles hängt nur von der Zeit ab und ist um den eigenen Mittelpunkt (0, 0) gezeichnet.
import {clamp,smooth} from './book3d.js'
const NS='http://www.w3.org/2000/svg'
const TAU=Math.PI*2
const noise=n=>{const x=Math.sin(n*127.1+11.7)*43758.5453;return x-Math.floor(x)}
const f=n=>n.toFixed(1)
const GLYPHS=['あ','学','π','本','A','∑','水','?','い','7','語','∞','ß','日','√','é']
const COUNT=12 // so viele Zeichen sind gleichzeitig unterwegs
export const FALL_TIME=1.7,FALL_GAP=.38

// Splitter auf der äußeren Umlaufbahn, in Grüppchen wie Sternenstaub
const arcs=(ring,count)=>Array.from({length:count},(_,i)=>{
 const a=Math.floor(noise(i+ring*50)*7)/7*TAU+noise(i*3+ring)*.5,len=.015+noise(i*5+ring)*.09,r=51+ring*2.2
 return`M${f(Math.cos(a)*r)} ${f(Math.sin(a)*r)}A${r} ${r} 0 0 1 ${f(Math.cos(a+len)*r)} ${f(Math.sin(a+len)*r)}`
}).join('')

export const holeDefs=`
<radialGradient id="bhGlow"><stop offset=".2" stop-color="#ffd9a0" stop-opacity=".62"/><stop offset=".45" stop-color="#e88f5c" stop-opacity=".24"/><stop offset="1" stop-color="#b4506a" stop-opacity="0"/></radialGradient>
<radialGradient id="bhDark"><stop offset=".45" stop-color="#07050b"/><stop offset="1" stop-color="#33202c"/></radialGradient>
<linearGradient id="bhRing" x1="0" x2="1"><stop stop-color="#fffdf6"/><stop offset=".55" stop-color="#fff0cf"/><stop offset="1" stop-color="#f7bd84"/></linearGradient>`
export const holeMarkup=`
<g class="bhSwarm" fill="none" stroke="#fff4dc" stroke-linecap="round"><path stroke-width=".8" opacity=".5"/><path stroke-width="1.3" opacity=".8"/><path stroke-width="2.2"/></g>
<g class="bhHole"><circle class="bhGlowing" r="104" fill="url(#bhGlow)"/><circle r="50" fill="#ffe9c9" opacity=".07"/>
<g class="bhOrbit" fill="none" stroke="#fff1d6" stroke-linecap="round"><path d="${arcs(0,20)}" stroke-width="1.3"/><path d="${arcs(1,14)}" stroke-width=".9" opacity=".7"/></g>
<g class="bhTilt"><path class="bhDisc" d="M-86 -.8C-58 -2.5 -45 -3 -31 -15H31C45 -3 58 -2.5 86 -.8Q88 0 86 .8C50 3.4 -50 3.4 -86 .8Q-88 0 -86 -.8Z" fill="url(#bhRing)"/>
<circle r="28" fill="url(#bhDark)" stroke="url(#bhRing)" stroke-width="12"/><circle r="24.8" fill="none" stroke="#b98768" stroke-width=".8"/>
<path class="bhDisc" d="M-60 -1.6Q0 -3 60 -1.6Q62 0 60 1.4Q0 3.2 -60 1.4Q-62 0 -60 -1.6Z" fill="#fffaf0"/></g></g>
<circle class="bhFlash" fill="none" stroke="#fff4dc"/>`

/** Kreisender Schwarm: birth 0 = Punkt, Mitte = weit draußen, 1 = wieder zusammengestürzt. */
export function swarmPaths(k,count=150){
 const at=(i,q)=>{
  const out=Math.sin(Math.PI*Math.pow(clamp(q),.72)),size=18+Math.pow(noise(i),.7)*150
  const a=noise(i+300)*TAU+q*(2.2+noise(i+90)*1.6)+Math.pow(clamp(q),4)*7
  return[Math.cos(a)*size*out,Math.sin(a)*size*out*.82]
 }
 const d=['','','']
 if(k<=0||k>=1)return d
 for(let i=0;i<count;i++){
  if(noise(i+700)*.35>k)continue // nach und nach erscheinen immer mehr
  const a=at(i,k),b=at(i,k-.011)
  d[i%11===0?2:i%3?0:1]+=`M${f(b[0])} ${f(b[1])}L${f(a[0])} ${f(a[1]+.1)}`
 }
 return d
}
/** Weg eines Schriftzeichens: löst sich vom Buch, kreist und wird beim Hineinfallen lang gezogen. */
export function glyphAt(i,time){
 const life=6.4,k=((time/life+i/COUNT)%1+1)%1,turn=Math.floor(time/life+i/COUNT)
 const side=noise(i+turn*17)-.5
 const r=22+36*(1-Math.pow(k,2.2))
 const a=Math.PI/2+side*.3-(.6*k+Math.pow(k,2.4)*1.1)*TAU
 return{k,x:Math.cos(a)*r*1.3,y:Math.sin(a)*r*.92,angle:a*180/Math.PI,
  size:1.05-.8*Math.pow(k,3),pull:1+1.5*Math.pow(k,5),
  alpha:smooth(k/.14)*(1-smooth((k-.88)/.12)),glyph:GLYPHS[(i*5+turn*3)%GLYPHS.length],since:k*life}
}
/** t: Sekunden seit dem ersten Aufbrechen; birth: Dauer des Schwarms; power: 0 bis 1, wie viel es heute
 * gefressen hat; clock: Takt für Drehung und Schwanken, läuft auch beim Rücklauf vorwärts. */
export function drawHole(root,t,birth,power=.5,gulp=0,clock=t-birth){
 const $=q=>root.querySelector(q),d=swarmPaths(t/birth)
 ;[...$('.bhSwarm').children].forEach((el,i)=>el.setAttribute('d',d[i]))
 const age=t-birth,k=clamp(age/.8),grow=k<=0?0:1+2.2*Math.pow(k-1,3)+1.2*Math.pow(k-1,2)
 const hole=$('.bhHole')
 hole.style.display=age>0?'':'none'
 hole.setAttribute('transform',`scale(${(grow*(.92+power*.14+gulp*.05)*(1+Math.sin(clock*1.7)*.008)).toFixed(4)})`)
 $('.bhGlowing').setAttribute('opacity',Math.min(1,.5+power*.5+gulp*.3).toFixed(3))
 $('.bhTilt').setAttribute('transform',`rotate(${(Math.sin(clock*.6)*1.2).toFixed(2)})`)
 root.querySelectorAll('.bhDisc').forEach(el=>el.setAttribute('transform',`scale(${smooth((age-.25)/.8).toFixed(3)} 1)`))
 ;[...$('.bhOrbit').children].forEach((el,i)=>el.setAttribute('transform',`rotate(${((clock*(i?-17:26))%360).toFixed(2)})`))
 const wave=clamp(age/.9),flash=$('.bhFlash')
 flash.setAttribute('r',f(6+170*(1-Math.pow(1-wave,3))))
 flash.setAttribute('stroke-width',f(7*(1-wave)))
 flash.setAttribute('opacity',age>0?(1-wave).toFixed(2):0)
}
/** Schriftzeichen steigen hinter dem Buch auf und fallen ins Loch. age: Sekunden seit dessen Entstehung. */
export function drawLetters(text,age){
 if(!text.childNodes.length)for(let i=0;i<COUNT;i++)text.append(document.createElementNS(NS,'text'))
 ;[...text.childNodes].forEach((el,i)=>{
  const g=glyphAt(i,age)
  // Nur Zeichen zeigen, die sich nach der Entstehung vom Buch gelöst haben
  const alpha=age-g.since>.5?g.alpha:0
  el.setAttribute('opacity',alpha.toFixed(2))
  if(!alpha)return
  if(el.textContent!==g.glyph)el.textContent=g.glyph
  el.setAttribute('transform',`translate(${f(g.x)} ${f(g.y)}) rotate(${f(g.angle)}) scale(${(g.size*g.pull).toFixed(3)} ${(g.size/g.pull).toFixed(3)}) rotate(${f(-g.angle*(1-g.k))}) translate(0 4)`)
 })
}

const sizeOf=word=>{const n=[...word].length;return/[\u2e80-\u9fff]/.test(word)?n<3?14:11:n<3?14:n<7?11:9}
const widthOf=word=>[...word].length*sizeOf(word)*(/[\u2e80-\u9fff]/.test(word)?1:.55)
/** So viele Wörter passen nebeneinander auf die Umlaufbahn. */
export const slotsFor=words=>Math.max(1,Math.min(10,words.length,Math.floor(380/(Math.max(...words.map(widthOf),1)+14))))
/** Offene Karten: steigen aus dem Buch, kreisen einmal herum und kehren zurück. */
export function orbitAt(i,slots,time,total){
 const life=20,s=time/life+i/Math.max(slots,6),k=(s%1+1)%1,turn=Math.floor(s),a=Math.PI/2-k*Math.PI*2
 return{k,x:Math.cos(a)*76,y:Math.sin(a)*47,alpha:smooth(k/.05)*(1-smooth((k-.95)/.05)),
  index:((slots-1-i+turn*slots)%total+total)%total,since:k*life}
}
/** Geschaffte Karte: k 0 bis 1 vom Buch in einer engen Spirale ins Loch. */
export function fallAt(k){
 const r=62*(1-Math.pow(k,1.8))+4*k,a=Math.PI*.5-Math.pow(k,1.5)*TAU*1.15
 return{x:Math.cos(a)*r*1.15,y:Math.sin(a)*r*.9,angle:a*180/Math.PI,size:1.1-.95*Math.pow(k,2.4),pull:1+1.4*Math.pow(k,4),alpha:smooth(k/.12)*(1-smooth((k-.92)/.08))}
}
/** Wie stark das Loch gerade schluckt, Sekunden seit Beginn des Fallens. */
export function gulpAt(time,count){
 let g=0
 for(let i=0;i<count;i++){const d=time-i*FALL_GAP-FALL_TIME*.93;if(d>0&&d<.5)g=Math.max(g,1-d/.5)}
 return g
}
/** words kreisen, fallen stürzen ab `start` nacheinander hinein. age: Sekunden seit Entstehung des Lochs. */
export function drawWords(group,age,{words,fallen,start,settled}){
 const slots=words.length?slotsFor(words):0
 while(group.childNodes.length<slots+fallen.length)group.append(document.createElementNS(NS,'text'))
 ;[...group.childNodes].forEach((el,i)=>{
  let g,word
  if(i<slots){g=orbitAt(i,slots,age,words.length);word=words[g.index];if(!settled&&age-g.since<.4)g.alpha=0}
  else if(i-slots<fallen.length){const k=(age-start-(i-slots)*FALL_GAP)/FALL_TIME;g=k>0&&k<1?fallAt(k):{alpha:0};word=fallen[i-slots]}
  else g={alpha:0}
  el.setAttribute('opacity',g.alpha.toFixed(2))
  if(!g.alpha)return
  if(el.textContent!==word){el.textContent=word;el.setAttribute('font-size',sizeOf(word))}
  const turn=g.angle==null?'':` rotate(${f(g.angle)}) scale(${(g.size*g.pull).toFixed(3)} ${(g.size/g.pull).toFixed(3)}) rotate(${f(-g.angle)})`
  el.setAttribute('transform',`translate(${f(g.x)} ${f(g.y)})${turn} translate(0 4)`)
 })
}
