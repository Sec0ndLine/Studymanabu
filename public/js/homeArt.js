// Bild auf der Startseite: ein Buch fällt aus dem Regal auf den Stapel, dann geht die Sonne auf
// oder sie stürzt zu einem Schwarzen Loch zusammen. „sonne“ zeigt nur den Sonnenaufgang.
// Jede Szene ist eine reine Funktion der Zeit, damit sich jedes Einzelbild prüfen lässt.
import * as S from './store.js'
import {h} from './ui.js'
import {t as tr} from './i18n.js'
import {turn,faces,paint,clamp,smooth,LEAVES} from './book3d.js'
import {drawHole,drawLetters,drawWords,gulpAt,holeDefs,holeMarkup,FALL_GAP,FALL_TIME} from './blackhole.js'
import {holeDay,wordsOf,wordOf,inFlow} from './dayhole.js'

const NS='http://www.w3.org/2000/svg'
export const scenes={loch:17,buch:6.6,sonne:3}
let away=false // im Lernfluss von Hand weggeschaltet, gilt bis zum nächsten Start
const flowing=()=>inFlow(S.reviews,Date.now(),Number(S.settings.dayStart??4))
/** Das Schwarze Loch kommt von selbst, wenn das Lernen läuft. Sonst bleibt es unerwähnt. */
export const scene=()=>!away&&flowing()?'loch':S.settings.homeArt==='sonne'?'sonne':'buch'
const HIT=2.6,FALL=1.55,SHELF=-330,SUN=128,HIDDEN=272
// Ablauf des Schwarzen Lochs: Sonne steigt auf, schrumpft zum Punkt, Sterne brechen heraus
const LIFT=4.9,BURST=6,BIRTH=3.1,HOLE={x:243,y:56}
const lerp=(a,b,k)=>a+(b-a)*k
const span=(t,a,b)=>clamp((t-a)/(b-a))
const spine=(x,w,height,fill,line)=>`<g><rect x="${x}" y="${-165-height}" width="${w}" height="${height}" rx="2.5" fill="${fill}" stroke="#4a2730" stroke-width="1.4"/><path d="M${x} ${-165-height*.8}h${w}M${x} ${-165-height*.72}h${w}M${x} ${-165-height*.16}h${w}" stroke="${line}" stroke-width="1.8"/></g>`

const markup=`
<defs>
<pattern id="haGrid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 14V0H14" fill="none" stroke="#925544" stroke-opacity=".14"/></pattern>
<linearGradient id="haFade"><stop stop-color="#000"/><stop offset=".39" stop-color="#fff"/></linearGradient><mask id="haSoft"><path fill="url(#haFade)" d="M0 0H510V210H0z"/></mask>
${holeDefs}
<clipPath id="haSky"><path d="M0 -400H510V181H476A188 12 0 0 0 100 181H0Z"/></clipPath>
</defs>
<g class="haPaper"><path fill="url(#haGrid)" mask="url(#haSoft)" d="M0 0H510V210H0z"/></g>
<g class="haNight" fill="#ffe9c6">${Array.from({length:46},(_,i)=>`<circle cx="${(i*197)%760-250}" cy="${(i*83)%196+6}" r="${(.5+(i*7%5)*.16).toFixed(2)}" opacity="${(.25+(i*3%5)*.13).toFixed(2)}"/>`).join('')}</g>
<g class="haWorld">
<g class="haShelf">
${spine(150,24,92,'#365965','#e9b55f')}${spine(175,18,104,'#d9a866','#8f4637')}${spine(194,27,84,'#803746','#e9b55f')}
<g class="haLean">${spine(238,26,98,'#55787b','#f3d9a8')}</g>
${spine(312,25,100,'#fff0d2','#793b37')}${spine(338,20,90,'#d96847','#fff0d2')}${spine(359,28,106,'#294752','#e9b55f')}${spine(388,19,94,'#8f4637','#f3c67d')}${spine(408,25,86,'#dfa36a','#803746')}
<path d="M118 -165H470V-156H118Z" fill="#b48668" stroke="#4a2730" stroke-width="1.4"/><path d="M150 -156v12l10 -12M428 -156v12l-10 -12" fill="#8f6148" stroke="#4a2730" stroke-width="1.2"/>
</g>
<g clip-path="url(#haSky)"><circle class="haSun" cx="330" cy="${SUN}" r="95"/></g>
<g class="haHole" transform="translate(${HOLE.x} ${HOLE.y})">${holeMarkup}</g>
<g class="haLetters" transform="translate(${HOLE.x} ${HOLE.y})" fill="#ffe9c6" text-anchor="middle" font-family="'Noto Serif CJK JP','Liberation Serif',serif" font-size="15"></g>
<g class="haDesk">
<ellipse cx="288" cy="181" rx="188" ry="12" fill="#b48668" opacity=".35"/>
<g class="haDust"></g>
<g transform="translate(357 104)"><g class="haMug">
<path d="M51 4C98 -14 89 43 57 44" fill="none" stroke="#294752" stroke-width="9"/>
<path d="M0 0H66L61 58Q57 77 31 77Q8 77 4 58Z" fill="#315662"/>
<path fill="#55787b" d="M40 1H62L58 58Q53 68 39 70Z"/>
<ellipse cx="33" rx="33" ry="7" fill="#202c39"/>
<g class="haPens"><path fill="#8f4637" d="M8 3L-9 -55L-5 -59L16 2Z"/><path fill="#f3c67d" d="M-9 -55L-11 -67L-5 -59Z"/>
<path d="M30 3L35 -71M44 4L64 -54" stroke="#753645" stroke-width="7"/><path d="M35 -71L35 -74M64 -54L65 -57" stroke="#edc492" stroke-width="7"/></g>
</g></g>
<g transform="translate(125 30)">
<g class="haLow"><path d="M219 121H24Q9 135 23 151H219Z" fill="#fff5db" stroke="#803746" stroke-width="5"/><path fill="#803746" d="M81 120H28Q7 136 27 152H87Z"/>
<path d="M95 130H213M106 138H213M115 144H208" stroke="#cca582"/>
<path d="M175 125V161L185 153L195 161V125Z" fill="#d96847"/></g>
<g class="haHigh"><path d="M5 87H188Q201 102 189 117H5Z" fill="#fff6e2" stroke="#243e49" stroke-width="5"/>
<path fill="#365965" d="M123 86H187Q206 102 188 118H121Z"/>
<path d="M129 89V115M177 89V115M180 89V115" stroke="#e9b55f" stroke-width="2"/>
<path d="M9 99H117M7 110H111" stroke="#c89d7b"/></g>
<g class="haOpen"><path d="M-18 83Q55 67 110 86Q159 70 232 83" fill="none" stroke="#793b37" stroke-width="7"/>
<path d="M-13 80L-28 43Q47 27 104 66Q153 30 233 45L226 80Q166 68 108 85Q62 67 -13 80" fill="#ffeac5" stroke="#c59068" stroke-width="1.5"/>
<path d="M105 65C77 30 40 14 -5 18L4 63Q63 52 107 85Z" fill="#fff8e9"/>
<path d="M105 65Q131 27 203 13L201 62Q151 54 107 85Z" fill="#fcf1da"/>
<path d="M105 65L107 85M15 30Q54 28 88 55M18 37Q58 35 88 60M20 45Q45 44 62 52M129 57Q147 39 190 30M129 62Q152 44 189 37M131 66Q151 53 177 48" fill="none" stroke="#bd8f74" stroke-width="1.6"/></g>
</g>
<g class="haBook" stroke-linejoin="round" stroke-linecap="round"></g>
<g transform="translate(104 52)"><path class="haStar" d="M19 15q-5 -15 -19 -15q14 -2 17 -17q3 13 16 15q-13 4 -14 17" fill="#90404c"/></g>
<g transform="translate(442 60)"><path class="haStar" d="M1 10q-1 -9 -12 -10q8 -1 11 -10q1 7 11 9q-10 4 -10 11" fill="#90404c"/></g>
</g>
</g>`

/** Haltung des fallenden Buchs zur Zeit t. Koordinaten wie im Bild, das Regal hängt weit darüber. */
export function bookPose(t,pull=0){
 const slip=smooth(span(t,.55,1.5)),p=span(t,1.5,HIT),after=Math.max(0,t-HIT)
 const ring=after?Math.exp(-after*6)*Math.cos(after*26):0
 const open=smooth(span(p,.5,1))
 const fall=Math.pow(p,FALL)
 const flat=after?lerp(76,90,smooth(after/.12)):76*open
 const leaves=[],curls=[]
 for(let i=0;i<LEAVES;i++){
  const u=i/(LEAVES-1)*2-1,side=i<LEAVES/2?-1:1
  const depth=side<0?i:LEAVES-1-i // 0 = liegt direkt auf dem Deckel
  const rest=side*(88-depth*.7),fan=u*flat*.82
  const loose=depth>2?(depth-2)/4:0
  const end=HIT+.35+loose*2.3
  const m=after?1-smooth(span(t,HIT+.02+loose*.5,end)):1
  const wave=after?Math.sin(after*(5.2+i*.37)+i*1.7)*16*loose*m*smooth(after/.3):0
  leaves.push(lerp(rest,fan,m)+wave)
  // Das Schwarze Loch zieht an den obersten Seiten
  if(pull&&loose)leaves[i]=lerp(leaves[i],side*(74-loose*24)+Math.sin(t*1.6+i*1.9)*5*loose,pull*loose)
  const settle=after?1-m:0
  curls.push(-side*(8+depth*2.2)*settle+(after?Math.sin(after*6.5+i*1.3)*26*loose*m*smooth(after/.25):-u*12*open))
 }
 // Seiten dürfen einander nicht durchdringen
 for(let i=1;i<LEAVES;i++)leaves[i]=Math.max(leaves[i],leaves[i-1]+.3)
 return{
  x:lerp(300,229,smooth(p))+Math.sin(p*Math.PI)*16,
  y:lerp(SHELF+110+slip*8,102,fall)+ring*2.5,
  tip:p<=0?-90+slip*20:lerp(-70,360,Math.pow(p,.92)),
  spin:Math.sin(p*Math.PI)*-34+(after?ring*4:0),
  roll:Math.sin(p*Math.PI)*28,
  look:lerp(0,17,smooth(p)),
  scale:1+slip*.05-.05*smooth(p),
  centre:lerp(40,0,smooth(span(p,.55,1))),
  left:flat,right:flat,leaves,curls
 }
}
function drawBook(group,t,pull){
 const b=bookPose(t,pull),view=turn(b),c=view([0,b.centre,0])
 paint(group,faces({...b,view:p=>{const v=view(p);return[v[0]-c[0],v[1]-c[1],v[2]-c[2]]}}))
 group.setAttribute('transform',`translate(${b.x.toFixed(2)} ${b.y.toFixed(2)})`)
}
const puffs=Array.from({length:18},(_,i)=>{
 const side=i%2?1:-1,k=((i*37)%18)/18
 return{side,delay:((i*7)%5)*.018,x:62+k*34,go:30+((i*53)%18)*2.6,up:3+((i*29)%18)*1.7,r:4+((i*11)%7)}
})
function drawDust(group,t){
 if(!group.childNodes.length)for(const _ of puffs)group.append(document.createElementNS(NS,'circle'))
 puffs.forEach((p,i)=>{
  const k=span(t,HIT+p.delay,HIT+p.delay+.95),out=1-Math.pow(1-k,3),el=group.childNodes[i]
  const r=k>0&&k<1?p.r*Math.min(1,k*7)*(1-k*k):0
  el.setAttribute('r',r.toFixed(2))
  el.setAttribute('cx',(229+p.side*(p.x+p.go*out)).toFixed(1))
  el.setAttribute('cy',(114-p.up*out).toFixed(1))
 })
}

/** Die Kamera fällt mit, hängt anfangs aber etwas hinterher. */
export function cameraShift(t){
 const p=span(t,1.5,HIT)
 return SHELF*(1-Math.pow(p,FALL))-Math.sin(p*Math.PI)*(1-p)*26
}
/**
 * Zeichnet Szene `name` zum Zeitpunkt t (Sekunden).
 * day: Karten von heute {words, fallen, start, power}; back: läuft die Entstehung rückwärts, die weiterlaufende Filmzeit, sonst 0.
 */
export function draw(svg,name,t,day=null,back=0){
 const $=q=>svg.querySelector(q),book=name!=='sonne',hole=name==='loch'
 const rise=hole?span(t,HIT+.5,LIFT):book?span(t,HIT+.9,HIT+3.1):span(t,.35,2.4)
 const up=1-Math.pow(1-rise,2.6)
 const sun=$('.haSun'),lift=hole?smooth(span(t,LIFT,BURST+.1)):0,pull=hole?smooth(span(t,BURST+BIRTH,BURST+BIRTH+1.6)):0
 sun.setAttribute('cx',lerp(330,HOLE.x,lift).toFixed(2))
 sun.setAttribute('cy',lerp(lerp(HIDDEN,SUN,up),HOLE.y,lift).toFixed(2))
 sun.setAttribute('r',hole&&t>BURST+BIRTH?0:(lerp(95,7,lift)-4.5*span(t,BURST,BURST+1.4)+4*span(t,BURST+BIRTH-.5,BURST+BIRTH)).toFixed(2))
 const tint=(a,b,white)=>Math.round(lerp(lerp(a,b,up),white,lift))
 sun.setAttribute('fill',`rgb(${tint(222,229,255)} ${tint(120,185,248)} ${tint(86,142,228)})`)
 svg.closest('.homeArt')?.classList.toggle('dusk',hole&&t>LIFT+.1)
 $('.haHole').style.display=hole&&t>BURST?'':'none'
 $('.haLetters').style.display=$('.haHole').style.display
 if(hole&&t>BURST){
  const age=t-BURST-BIRTH
  drawHole($('.haHole'),t-BURST,BIRTH,day?day.power:.5,day&&!back?gulpAt(age-day.start,day.fallen.length):0,(back||t)-BURST-BIRTH)
  if(back)$('.haLetters').style.display='none'
  else if(day)drawWords($('.haLetters'),age,day)
  else drawLetters($('.haLetters'),age)
 }
 // Die Kamera geht etwas zurück und macht Platz über dem Buch
 const zoom=1-.25*lift
 $('.haDesk').setAttribute('transform',`translate(${(288*(1-zoom)).toFixed(2)} ${(193*(1-zoom)).toFixed(2)}) scale(${zoom.toFixed(4)})`)
 const shift=book?cameraShift(t):0
 const after=book?Math.max(0,t-HIT):0,ring=after?Math.exp(-after*7)*Math.sin(after*30):0
 $('.haWorld').setAttribute('transform',`translate(0 ${(-shift+ring*1.6).toFixed(2)})`)
 $('.haShelf').style.display=shift<-60?'':'none'
 $('.haOpen').style.display=book?'none':''
 $('.haBook').style.display=$('.haDust').style.display=book?'':'none'
 if(book){
  drawBook($('.haBook'),back||t,pull);drawDust($('.haDust'),t)
  const gap=smooth(span(t,1.5,1.85))
  $('.haLean').setAttribute('transform',`rotate(${lerp(13,27,gap*gap).toFixed(2)} 264 -165)`)
 }
 const hop=after?Math.max(0,Math.sin(Math.min(after/.28,1)*Math.PI))*5:0
 $('.haMug').setAttribute('transform',`translate(0 ${(-hop).toFixed(2)}) rotate(${(ring*2.2).toFixed(2)} 31 77)`)
 $('.haPens').setAttribute('transform',`rotate(${((after?Math.exp(-after*3.4)*Math.sin(after*21)*5:0)-pull*(5+Math.sin((back||t)*2.3)*.8)).toFixed(2)} 33 20)`)
 $('.haHigh').setAttribute('transform',`translate(${(ring*1.2).toFixed(2)} ${(Math.abs(ring)*1.6).toFixed(2)})`)
 svg.querySelectorAll('.haStar').forEach((el,i)=>{
  const at=(book?HIT+2.6:1.9)+i*.25,k=span(t,at,at+.5),s=hole||k<=0?0:1+Math.sin(k*Math.PI)*.3-(1-k)*(1-k)
  el.setAttribute('transform',`scale(${Math.max(0,s).toFixed(3)})`)
 })
}

/** Ist alles geschafft, wird das Loch wieder zum Stern: Filmzeit zu Szene und Szenenzeit. */
export function sunriseStory(t,turnAt){
 if(t<turnAt)return{t,back:0,over:false}
 const b=BURST+BIRTH+1.6-(t-turnAt)*1.5 // ab hier ist das Loch voll entfaltet
 return{t:Math.max(LIFT,b),back:t,over:b<=LIFT}
}
const told=new Set() // Karten, deren Sturz ins Loch schon zu sehen war
let risen=false // der Sonnenaufgang nach getaner Arbeit läuft von selbst nur einmal
/** Karten von heute für die Szene; null, wenn heute nichts ansteht und nichts geübt wurde. */
function today(all){
 const d=holeDay()
 if(!d.done)risen=false
 const now=new Set(d.eaten)
 for(const id of told)if(!now.has(id))told.delete(id) // wieder fällig: darf erneut fallen
 const words=wordsOf(d.open.length?d.open:d.waiting)
 if(!words.length&&!d.eaten.length)return null
 const fallen=d.eaten.filter(id=>all||!told.has(id)).slice(-10).map(id=>wordOf(S.cards.get(id))).filter(Boolean)
 d.eaten.forEach(id=>told.add(id))
 return{words,fallen,power:d.power,done:d.done,start:.9}
}
let seen=false // pro Programmstart läuft die Animation einmal von selbst
export function homeArt(){
 const svg=document.createElementNS(NS,'svg')
 svg.setAttribute('viewBox','0 0 510 210');svg.setAttribute('aria-hidden','true')
 svg.innerHTML=markup
 let frame=0
 const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches
 const play=from=>{
  cancelAnimationFrame(frame)
  const name=scene(),end=scenes[name],alive=name==='loch'
  const day=alive?today(!from):null,done=!!day?.done
  // Nach getaner Arbeit bleibt die Sonne stehen
  if(done&&(still()||from&&risen))return draw(svg,'buch',scenes.buch)
  if(still())return draw(svg,name,end,day)
  let t=from===true?end:0,last=0,shown=-1
  if(day&&from){day.start=end-BURST-BIRTH+.6;day.settled=true}
  const turnAt=day?BURST+BIRTH+day.start+day.fallen.length*FALL_GAP+FALL_TIME+.4:0
  const show=()=>{
   if(!done)return draw(svg,name,alive?t:Math.min(t,end),day)
   const s=sunriseStory(t,turnAt)
   if(s.over){risen=true;draw(svg,'buch',scenes.buch);return true}
   draw(svg,name,s.t,day,s.back)
  }
  show()
  const tick=now=>{
   if(!svg.isConnected&&last)return
   // Hinter einem offenen Fenster wie „Was ist neu“ wartet die Szene
   if(!document.querySelector('.modal-back'))t+=last?Math.min(.05,(now-last)/1000):0
   last=now
   // Das Schwarze Loch dreht sich danach weiter: gedrosselt und nur, solange es zu sehen ist
   const calm=t>end
   if(!calm||done||alive&&t-shown>.03&&svg.getBoundingClientRect().bottom>0){if(show())return;shown=t}
   if(!calm||alive)frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 const again=tr('Animation noch einmal abspielen')
 const root=h('div',{class:'homeArt'},h('button',{class:'haPlay',type:'button',title:again,'aria-label':again,onclick:()=>play()},svg),
  h('button',{class:'haSwap',type:'button',onclick:()=>{const all=flowing()?['loch','buch','sonne']:['buch','sonne'],next=all[(all.indexOf(scene())+1)%all.length];away=next!=='loch';if(away)S.setSetting('homeArt',next);play()}},tr('Motiv wechseln')))
 play(seen)
 seen=true
 return root
}
