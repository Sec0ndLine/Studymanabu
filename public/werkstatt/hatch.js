import { t as _t, T as _T } from '../js/i18n.js';
import {h} from '../js/ui.js'
import {ranks,hues,SELTEN_NAME,zeichne} from './life.js'
import {imprint,motifs} from './edition.js'
import {patternName} from './pattern.js'
import {form,clockText} from './progress.js'
import {shine} from './prism.js'
import {animus} from './animus.js'
import {breakthrough} from './breakthrough.js'
const box=(cls,...kids)=>h('div',{class:cls},...kids)
export const seconds=[3.4,3.8,4.4,5.2,6.4,7.8,9.5]
const {PI,sin,cos,min,max,floor}=Math,TAU=PI*2
const clamp=x=>min(1,max(0,x)),span=(p,a,b)=>clamp((p-a)/(b-a)),out=x=>1-(1-x)**3
const SIZE=800,X=400,Y=410,BURST=.7,FRESH=3.4
// The shell outline, centred on 0/0 and about 340 by 420 units large.
const shell=new Map()
function outline(){
 if(!shell.has('path'))shell.set('path',new Path2D('M0 -212C-128 -212 -258 186 0 196C258 186 128 -212 0 -212Z'))
 return shell.get('path')
}
/**
 * Plays the hatching of a card that is already saved. With `used` the merged
 * Minis fly into the egg first. Closing early never loses anything.
 * A new card shoots out of the egg and breaks the walls (breakthrough.js). Until it is reborn
 * neither colour nor duration may tell its rank. A merged card has a known rank and just hatches.
 */
export function hatch(k,{used=[],state={forge:{roster:[],looks:{}}},onclose,preview=false,next=_t('Ins Sammelbuch')}={}){
 const rank=max(0,ranks.indexOf(k.seltenheit)),print=imprint(k)
 const flies=!used.length,shown=flies?0:rank
 let color=hues[shown]
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
 let n=k.seed^0x5bd1e995
 const rnd=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 const intro=used.length?2.2:0,length=flies?FRESH:seconds[rank]
 const scene=h('canvas',{class:'hatchScene',width:SIZE,height:SIZE,'aria-hidden':'true'}),c=scene.getContext('2d')
 const back=h('canvas',{class:'hatchBack',width:600,height:900,'aria-hidden':'true'})
 const mini=box('hatchMini'),guests=used.map(v=>h('div',{class:'hatchGuest',html:zeichne(v,form(v),{})}))
 const early=flies&&!calm?h('canvas',{width:600,height:900}):null
 const flyer=early&&h('div',{class:'hatchFlyer','aria-hidden':'true'},early,h('div',{html:zeichne(k,1,{})}))
 const stage=box('hatchStage',back,scene,...guests,mini,flyer)
 const text=box('hatchText',h('small',{},(preview?_t('VORSCHAU · '):'')+SELTEN_NAME[k.seltenheit].toUpperCase()),h('h2',{},k.name),
  h('p',{},[k.living?_t('Lebende Edition'):'',motifs[print.style],patternName(print)].filter(Boolean).join(' · ')),
  used.length?h('p',{},_t('Gesamtzeit ')+clockText(k.fusion.ms)):null)
 const button=h('button',{type:'button',onclick:()=>finished?dialog.close():finish()},_t('Überspringen'))
 const dialog=h('dialog',{class:'hatch','aria-label':preview?_t('Schlüpfen ansehen'):_t('Ein neuer Mini schlüpft'),onclose:()=>{cancelAnimationFrame(raf);flight?.stop();view.stop();driver?.stop();dialog.remove();onclose?.()}},stage,text,button)
 dialog.style.setProperty('--foil',color)
 document.body.append(dialog);dialog.showModal()
 const view=shine(back,k,.75)
 // The flying card looks like the lowest rank.
 if(early)shine(early,{...k,seltenheit:ranks[0]},.75).stop()
 let raf=0,finished=false,driver,flight,start=performance.now(),pieces
 const cracks=Array.from({length:7},(_,i)=>{
  let a=TAU*i/7+rnd()*.5,x=(rnd()-.5)*30,y=-30+rnd()*40
  const line=[[x,y]]
  for(let j=0;j<9;j++){const b=a+(rnd()-.5)*1.5,d=17+rnd()*17;x+=cos(b)*d;y+=sin(b)*d;line.push([x,y])}
  return line
 })
 const dust=Array.from({length:90+shown*35},()=>[rnd()*TAU,rnd(),rnd()])
 function glow(x,y,r,tone,power){
  if(power<=0)return
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,tone);g.addColorStop(1,'transparent')
  c.save();c.globalAlpha=clamp(power);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
 }
 function egg(){
  c.save();c.clip(outline());c.drawImage(early||back,-190,-260,380,570)
  const shade=c.createRadialGradient(-55,-85,20,0,0,235)
  shade.addColorStop(0,'#ffffff70');shade.addColorStop(.3,'#ffffff00');shade.addColorStop(.72,'#05081a40');shade.addColorStop(1,'#05081ae0')
  c.fillStyle=shade;c.fillRect(-200,-220,400,430)
  c.beginPath();c.ellipse(-58,-112,20,44,.48,0,TAU);c.fillStyle='#ffffff5c';c.fill();c.restore()
  c.strokeStyle='#ffe6b0';c.lineWidth=3;c.stroke(outline())
 }
 function shatter(){
  const copy=h('canvas',{width:440,height:440})
  const d=copy.getContext('2d');d.translate(220,220);d.save();d.clip(outline());d.drawImage(early||back,-190,-260,380,570);d.restore()
  const count=13,turns=Array.from({length:count},(_,i)=>TAU*(i+rnd()*.55)/count),edge=turns.map(()=>70+rnd()*60)
  pieces=turns.flatMap((a,i)=>{
   const j=(i+1)%count,b=turns[j]+(j?0:TAU),at=(w,r)=>[cos(w)*r,sin(w)*r]
   return [[[0,-10],at(a,edge[i]),at(b,edge[j])],[at(a,edge[i]),at(a,330),at(b,330),at(b,edge[j])]].map((points,ring)=>({
    points,copy,a:(a+b)/2,fast:(ring?330:200)+rnd()*210,spin:(rnd()-.5)*7,mid:at((a+b)/2,ring?140:50)}))
  })
 }
 function draw(p,now){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,SIZE,SIZE);c.translate(X,Y)
  // The light climbs through the ranks and stops at the real one.
  const climb=min(shown,floor(span(p,.16,.6)*(shown+1))),tone=hues[climb]
  if(p<BURST){
   const charge=span(p,.1,BURST)
   glow(0,0,390,tone,.2+.6*charge)
   c.save();c.globalCompositeOperation='lighter'
   for(const [a,d,s] of dust){
    const q=(d+p*(1.1+s))%1,r=390*(1-q),w=a+q*1.7
    c.globalAlpha=q*charge*.9;c.fillStyle=s>.7?'#fff1cc':tone
    c.beginPath();c.arc(cos(w)*r,sin(w)*r,1+s*2.6,0,TAU);c.fill()
   }
   c.restore()
   // Three knocks from inside, each stronger than the last.
   let shake=0
   for(const [at,force] of [[.24,.07],[.4,.11],[.54,.16]]){const u=span(p,at,at+.1);if(u>0&&u<1)shake+=sin(u*PI*6)*(1-u)*force}
   if(p>.64)shake+=sin(now*.09)*.03
   const drop=span(p,0,.1),fall=(1-out(drop))*-330,squash=1+.1*sin(clamp((p-.07)/.09)*PI)
   c.save();c.globalAlpha=drop;c.beginPath();c.ellipse(0,208,130*drop,20*drop,0,0,TAU);c.fillStyle='#00000066';c.fill()
   c.translate(0,196+fall);c.rotate(shake);c.scale(squash,2-squash);c.translate(0,-196)
   egg()
   const open=max(.34*span(p,.25,.31),.67*span(p,.41,.47),span(p,.55,.63))
   if(open){
    c.save();c.clip(outline());c.lineJoin='round'
    for(const line of cracks){
     const last=open*(line.length-1)
     c.beginPath();line.forEach(([x,y],i)=>{if(i<=last)c.lineTo(x,y)})
     c.shadowColor=tone;c.shadowBlur=24;c.strokeStyle=tone;c.lineWidth=3+open*7;c.stroke()
     c.shadowBlur=8;c.strokeStyle='#fffdf0';c.lineWidth=1.5+open*3.5;c.stroke()
    }
    c.restore()
   }
   c.restore()
   const beams=span(p,.6,BURST)
   if(beams){
    c.save();c.globalCompositeOperation='lighter'
    for(let i=0;i<12;i++){
     const a=TAU*i/12+now*.0003,w=.05+.04*(i%3),r=540*beams
     const g=c.createRadialGradient(0,0,20,0,0,r);g.addColorStop(0,'#fffbe6');g.addColorStop(1,'transparent')
     c.globalAlpha=.6*beams;c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(cos(a-w)*r,sin(a-w)*r);c.lineTo(cos(a+w)*r,sin(a+w)*r);c.fill()
    }
    c.restore();glow(0,0,330,'#fffdf0',beams**2)
   }
  }else{
   if(!pieces)shatter()
   const u=span(p,BURST,1),t=u*length*(1-BURST)
   glow(0,0,flies?385:400,color,.75*(1-(flies&&!finished?1:.55)*u));glow(0,0,flies?385:560,'#fffdf0',1-u*3.2)
   c.save();c.globalCompositeOperation='lighter'
   for(let i=0;i<(flies?0:1+min(3,rank));i++){
    const r=out(clamp(u*1.5-i*.13))*390
    if(r){c.globalAlpha=(1-r/390)*.9;c.strokeStyle=color;c.lineWidth=9*(1-r/390)+1;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
   }
   for(const [a,d,s] of dust){
    const r=out(u)*(120+d*290);c.globalAlpha=(1-u)*(.4+s*.6);c.fillStyle=s>.6?'#fff1cc':color
    c.beginPath();c.arc(cos(a)*r,sin(a)*r+u*u*70,1+s*4,0,TAU);c.fill()
   }
   c.restore()
   for(const v of pieces){
    const alpha=1-span(u,.35,.85);if(alpha<=0)continue
    c.save();c.globalAlpha=alpha
    c.translate(cos(v.a)*v.fast*t+v.mid[0],sin(v.a)*v.fast*t+v.mid[1]+420*t*t);c.rotate(v.spin*t);c.scale(1-u*.3,1-u*.3);c.translate(-v.mid[0],-v.mid[1])
    c.beginPath();for(const [x,y] of v.points)c.lineTo(x,y);c.closePath();c.clip();c.drawImage(v.copy,-220,-220);c.restore()
   }
  }
  if(flies&&!finished)return
  const come=span(p,BURST+.02,.9),s=come?1+.32*sin(come*PI*2.2)*(1-come)-(1-out(clamp(come*2.4))):0
  mini.style.transform='scale('+max(0,s)+') translateY('+-34*sin(span(p,.74,.94)*PI)+'px)'
  back.style.opacity=out(span(p,.76,1));back.style.transform='translate(-50%,-50%) rotateY('+(1-out(span(p,.76,1)))*95+'deg)'
 }
 function gather(u){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,SIZE,SIZE);c.translate(X,Y)
  glow(0,0,130+260*u,hues[max(0,rank-1)],u);glow(0,0,160,'#fffdf0',u**5)
  guests.forEach((v,i)=>{
   const a=TAU*i/guests.length-PI/2+u*u*7,r=36*(1-u**3)
   v.style.left=50+cos(a)*r+'%';v.style.top=51+sin(a)*r+'%';v.style.opacity=clamp(u*8)*(1-span(u,.88,1))
   v.style.transform='translate(-50%,-50%) scale('+(1-.75*u**3)+')'
  })
 }
 function finish(){
  if(finished)return
  finished=true;cancelAnimationFrame(raf)
  for(const v of guests)v.remove()
  flight?.stop();flyer?.remove();mini.style.transformOrigin='';color=hues[rank];dialog.style.setProperty('--foil',color)
  if(!pieces)shatter()
  draw(1,performance.now())
  driver=animus.attach(mini,k,1,state,{},{map:true,album:true,special:-1,tier:0})
  dialog.classList.add('born');button.textContent=preview?_t('Schließen'):next;button.focus()
 }
 // Places the reborn card: card and Mini turn and grow around the same point.
 function born(size,turn){
  const move=`rotate(${turn}deg) scale(${size})`
  back.style.opacity=1;back.style.transform='translate(-50%,-50%) '+move
  mini.style.transformOrigin='50% '+stage.clientWidth*.16+'px';mini.style.transform=move
 }
 function tick(now){
  if(!dialog.isConnected)return
  const t=(now-start)/1000
  if(t<intro)gather(clamp(t/intro))
  else{
   if(guests[0]?.isConnected)for(const v of guests)v.remove()
   const p=(t-intro)/length
   if(flies){
    const ms=(p-BURST)*length*1000
    draw(clamp(p),now)
    if(ms>=0){
     flight??=breakthrough({rank,dialog,stage,flyer,born,reveal:()=>dialog.style.setProperty('--foil',hues[rank])})
     if(ms>=flight.end){finish();return}
     flight.draw(ms)
    }
   }else{
    if(p>=1){finish();return}
    draw(max(0,p),now)
   }
  }
  raf=requestAnimationFrame(tick)
 }
 mini.innerHTML=zeichne(k,1,{})
 if(calm)finish();else tick(start)
 return dialog
}
