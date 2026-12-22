import {m,local} from './namen.js'
import {t as _t} from '../js/i18n.js'
import {form} from './progress.js'
import {texture,signature,mantle} from './tide.js'
import {h} from '../js/ui.js'
import {miniLines,miniPet,zeichne,ranks,hues,SELTEN_NAME} from './life.js'
export const animus=(()=>{
// Catalogue and deterministic cosmetic milestones. No simulation writes to a pet.
const catalog=[
'Seelenfeuer ff5734 ffe38f','Plasmasturm 827aff 8af9ff','Monddämmerung 9456ff ffb95a','Tausend Blüten ff8ed2 ffe0ed','Gravitationsfeld 895bff f7b3ff','Allsehendes Auge f45194 ffcf80','Absoluter Nullpunkt 44ceff d2ffff','Blutmond e52d52 ff9f8f','Arkanes Archiv 948aff ffe0a2','Kosmischer Nebel 7555ff 54eaff','Seelenschwarm 40e9ce f3ff8b','Zeitverzerrung f7ae54 ffe7af','Lebendige Tusche 383450 d8c7ff','Prismatische Resonanz 61edff ff6edd','Leere 4f398d b691ff','Sonnenfeuer ff903a ffe9a6','Schattenlegion 4932a8 a787ff','Runenkreis a384ff ffd698','Sternenregen 579eff ffe5aa','Klingenkranz c8d4ff 8cb8fc','Nordlicht 23dfa3 b683ff','Kristallgarten 90c659 9dffdc','Seifenblasen 71c6ff ff94df','Glühwürmchen c7ff6a ffe679','Sonnenwinde ff8664 fff6b4','Spiegelmond b8caff fecbed','Traumquallen 4c9dff ff91d9','Geisterlaternen f57551 ffe689','Schwarze Federn 524c99 beb7ff','Sternbilder 809aff ffe8c0'
].map(s=>{const [name,c1,c2]=s.match(/^(.+) (\w+) (\w+)$/).slice(1);return {name,c1:'#'+c1,c2:'#'+c2}})
const TAU=Math.PI*2,{sin,cos,PI,pow,abs}=Math,clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))

const rng=x=>()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
const rankNames=local(ranks.map(v=>SELTEN_NAME[v]))
const traits=local(['Geduldig','Neugierig','Mutig','Wild','Schüchtern','Verspielt'])
const realms=local(['Sternenmeer','Endlose Bibliothek','Roter Blütengrund','Wolkentempel','Schwerelosigkeit'])
const singular=['Pixelbrecher','Vierte Dimension','Traumwanderer','Lebendige Zeichnung','Der falsche Boss','Beobachter']
const acts=local(['Schlafen','Buch lesen','Trainieren','Falter jagen','Erschrecken','Aura fangen','Augen zuhalten','Zeiger fangen','Streicheln','Rüstung richten','Fund zeigen','Notieren','Antwort versuchen','Jubeln','Lesebrille','Trinkpause'])
const names={aura:'Aura',travel:'Fortbewegung',body:'Körper',eyes:'Augen',trail:'Spur',sat:'Satellit',wing:'Flügel',floor:'Bodenzeichen',spawn:'Erscheinen',sound:'Klang',world:'Dimension'}
const choices={aura:[...catalog.slice(0,15).map(q=>q.name),'Schattenlegion','Uralte Magie'],travel:['Schattenreise','Papierfaltung','Blitzschritt','Portalreise','Sternenspur','Pflanzenpfad','Tintensprung','Schwarmform','Wolkenritt','Zeitreise'],body:['Kristall','Schatten','Gold','Porzellan'],eyes:['Galaxie','Flamme','Runen','Heterochromie'],trail:['Blätter','Asche','Sterne','Eiskristalle'],sat:['Schwert','Mond','Bücher','Geister'],wing:['Mechanisch','Himmlisch','Dämonisch','Kristallin'],floor:['Magiekreis','Blumen','Raumrisse'],spawn:['Meteor','Portal','Beschwörung','Explosion'],sound:['Glockenspiel','Flüstern','Donner','Walgesang'],world:realms}
const keys=Object.keys(choices),items=[]
for(const key of keys)choices[key]=local(choices[key])
for(let j=0;j<17;j++)for(const key of keys)if(j<choices[key].length)items.push([key,j])
choices.body.push('Sternenform');items.push(['body',4])
choices.aura.push('Sternenregen')
items.push(['aura',17])
const need=(key,v)=>v<0||(key==='aura'&&(v===4||v===17))?0:Math.max(0,2*(items.findIndex(([a,b])=>key===a&&v===b)-3))
function nature(k){
 const w=k.werte,v=[w.geduld,w.neugier,w.mut,w.wildheit]
 if(w.mut<=3&&w.wildheit<=4)return 4
 if(w.neugier>=7&&w.wildheit>=5&&w.wildheit<9)return 5
 return v.indexOf(Math.max(...v))
}
const rank=k=>Math.max(0,ranks.indexOf(k.seltenheit))
function load(state,k){
 const raw=state.forge.looks?.[k.seed]||{}
 return Object.fromEntries(keys.map(key=>[key,Number.isInteger(raw[key])&&raw[key]>=-1&&raw[key]<choices[key].length?raw[key]:-1]))
}
function equip(state,k,look){
 if(!state.forge.roster.includes(k))return false
 const fresh={}
 for(const key of keys){
  const n=look[key]
  if(!Number.isInteger(n)||n< -1||n>=choices[key].length||need(key,n)>state.score)return false
  fresh[key]=n
 }
 ;(state.forge.looks??={})[k.seed]=fresh
 return true
}
const node=(c,...kids)=>h('div',{class:c},...kids)
const button=(s,fn,on=false)=>h('button',{type:'button',class:on?'isOn':'',onclick:fn},s)
function audio(type){
 if(type<0||!window.AudioContext)return
 const ac=new AudioContext(),a=ac.currentTime
 const g=ac.createGain();g.connect(ac.destination);g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(.065,a+.08);g.gain.exponentialRampToValueAtTime(.0001,a+1.6)
 if(type===1||type===2){
  const buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),v=buf.getChannelData(0)
  for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter();filter.type=type===1?'bandpass':'lowpass';filter.frequency.value=type===1?1450:126;src.buffer=buf;src.connect(filter);filter.connect(g);src.start()
 }
 for(let [i,f] of [[660,990,1320],[],[61,47],[240,362]][type].entries()){
  const osc=ac.createOscillator();osc.frequency.value=f;osc.frequency.exponentialRampToValueAtTime(type===3?f*.42:type===2?24:f,a+1.4);osc.connect(g);osc.start(a+i*.14);osc.stop(a+1.7)
 }
 setTimeout(()=>ac.close(),2000)
}
const lengths={boss:5.7,wake:7,realm:7,spawn:3,walk:4,legion:5,act:3.4,special:9}
function auraId(k,look){
 const explicit=signature(look)
 if(explicit>=0)return explicit
 // Preserve inherited effects for cards collected before the aura draw.
 return k.auraRoll??(rank(k)>=2?k.seed%17:-1)
}
function attach(host,k,level,state,gear={},options={}){
 const tier=options.tier??rank(k),persona=options.persona??nature(k),look=options.look||load(state,k)
 const test=options.test,eco=options.map,dim=look.world<0?k.seed%5:look.world
 const id=options.quiet?-1:auraId(k,look)
 const field=id===4||id===17
 const spec=field&&!test?-1:options.special??(tier===6?k.seed%6:-1)
 const pal=catalog[id<0?9:id>=15?id+1:id],color=pal.c2,ink=pal.c1
 const mix={seed:k.seed,bloom:eco?20:70}
 const effect={...pal,id:id>=15?id+1:id,count:eco?15:32,speed:100,power:look.aura>=0?94:tier===2?51:83,radius:100,gravity:0,rings:id===16?3:1,trails:id===1?2:0}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const area=node('fxArea'),body=node('fxCore'),rear=h('canvas',{'aria-hidden':'true'}),front=h('canvas',{'aria-hidden':'true'})
 const res=eco?320:864
 for(const c of [rear,front]){c.width=res;c.height=res}
 const aCtx=rear.getContext('2d'),bCtx=front.getContext('2d')
 let ctx=aCtx,phase=0,pos,travel=230,scene='',started=0,at=0,paused=false,freeze=0,last=0,action=0,raf=0,px=0,py=0,hover=false,motionAt=0,nextIdle=6+k.seed%6,nextBoss=18,drawn=-1,follow=0,history=[]
 const baseTime=performance.now()
 const time=()=>paused?freeze:(performance.now()-baseTime)/1000-at
 area.append(rear,body,front);host.replaceChildren(area)
 const genes=['saturate(.6) hue-rotate(134deg) brightness(1.34)','drop-shadow(0 0 9px #8f67ff)','sepia(1) saturate(3.2) brightness(1.1)','saturate(.24) brightness(1.55)','drop-shadow(0 0 10px #d791ff)'][look.body]||''
 let eyes=[],traces=[],raster=null
 function oval(x,y,a,b,c,r){ctx.beginPath();ctx.ellipse(x,y,a,b,r,0,TAU);ctx.fillStyle=c;ctx.fill()}
 function redraw(L){
  if(drawn===L)return
  drawn=L
  for(const ghost of traces)ghost.remove()
  traces=[];raster=null
  body.innerHTML=zeichne(k,L,gear)
  eyes=[...body.querySelectorAll('.mBlink')]
  if(!eyes.length)eyes=[...body.querySelectorAll('ellipse,circle')].filter(e=>Math.abs(+e.getAttribute('cy')-72)<18&&Number(e.getAttribute('r')||e.getAttribute('rx'))<10).slice(0,2)
  if(look.eyes>=0)eyes.forEach((g,j)=>{
   const col=['#cda6ff','#ff872d','#a2ffde',j%2?'#ffbf57':'#78e6ff'][look.eyes]
   const spot=g.querySelector('ellipse,path')||g
   spot.setAttribute('fill',col);g.style.filter='drop-shadow(0 0 3px '+col+')'
   if(look.eyes===2&&g.tagName==='g')g.insertAdjacentHTML('beforeend','<path d="M-3 -3L3 0L-3 3V-3" stroke="#15444d" fill="none" stroke-width="1.2"/>')
  })

  if(spec===0||spec===3){
   const svg=body.querySelector('svg').cloneNode(true);svg.setAttribute('width',240);svg.setAttribute('height',240)
   const image=new Image()
   image.onload=()=>{if(drawn===L){const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').drawImage(image,0,0,32,32);raster=c}}
   image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
  }
  if(id===11||look.travel===9){
   for(let j=0;j<3;j++){
    const el=node('fxEcho')
    el.innerHTML=zeichne(k,L,gear);el.style.opacity=0
    area.insertBefore(el,body);traces.push(el)
   }
  }
 }
 redraw(level)
function circle(x,y,s,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,Math.max(.01,s),0,TAU);ctx.fill()}
function ellipse(x,y,s,h,c,w=1,rot=0){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.ellipse(x,y,Math.max(s,.01),Math.max(h,.01),rot,0,TAU);ctx.stroke()}
function poly(pts,c,w=0){ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);if(w){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}}
function local(x,y,a,s,fn){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(s,s);fn();ctx.restore()}
function glow(x,y,s,c,p=1){
 const g=ctx.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,c);g.addColorStop(.4,c+'68');g.addColorStop(1,c+'00')
 ctx.save();ctx.globalAlpha*=clamp(p);ctx.fillStyle=g;ctx.fillRect(x-s,y-s,2*s,2*s);ctx.restore()
}
function spark(x,y,s,c){poly([[x,y-s],[x+s*.2,y-s*.2],[x+s*.75,y],[x+s*.2,y+s*.2],[x,y+s],[x-s*.2,y+s*.2],[x-s*.75,y],[x-s*.2,y-s*.2]],c)}
function glyph(x,y,size,c,i){ctx.font=size+'px serif';ctx.textAlign='center';ctx.fillStyle=c;ctx.fillText('✧☽♢✴ᚱᚷᛞᛇᚠᛉ'[i%10],x,y+size*.3)}
function bolt(x,y,x2,y2,c,t){
 const pts=[];for(let i=0;i<=12;i++){const f=i/12,d=sin(f*PI)*11;pts.push([x+f*(x2-x)+d*sin(i*57+t),y+f*(y2-y)+d*cos(i*24+t)])}poly(pts,c+'77',5);poly(pts,c,1.3)
}
function ring(x,y,r,c,t,n=24){
 local(x,y,t,r/100,()=>{ellipse(0,0,99,99,c,1);ellipse(0,0,83,83,c,.65)
 for(let i=0;i<n;i++)local(0,0,i*TAU/n,1,()=>{glyph(0,-91,10,c,i);poly([[0,-99],[0,-(i%3?103:109)]],c,.85)})
 for(let j=0;j<2;j++)poly(Array.from({length:5},(_,i)=>[82*cos(i*PI/2+j*.78),82*sin(i*PI/2+j*.78)]),c+'88',.8)
 })
}
function particle(kind,x,y,a,s,c,i,t){
 local(x,y,a,s,()=>{
 switch(kind){
 case 1:spark(0,0,5,c);break
 case 2:poly([[0,-8],[4,0],[0,8],[-4,0]],c);poly([[0,-7],[3,0],[0,5]],'#ffffffaa');break
 case 3:circle(0,0,1.8,c);break
 case 4:ellipse(0,0,4,4,c);circle(-2,-2,.75,'#ffffff');break
 case 5:glyph(0,0,11,c,i);break
 case 6:ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-5,0);ctx.bezierCurveTo(1,-8,7,-4,5,0);ctx.bezierCurveTo(7,4,1,7,-5,0);ctx.fill();break
 case 7:for(const d of [-1,1]){circle(d*3*abs(sin(t*6+i)),0,3,c);circle(d*2,3,1.8,c)}break
 case 8:ctx.fillStyle=c;ctx.fillRect(-3,-5,6,10);ctx.fillStyle='#ffecb4';ctx.fillRect(-2,-4,4,8);circle(0,6,1,c);break
 case 9:poly([[-1,-9],[1,-9],[2,4],[0,11],[-2,4]],c);poly([[-5,-6],[5,-6]],'#ffda94',2);break
 case 10:circle(0,0,5,c+'ac');for(let j=-1;j<2;j++)poly([[j*3,1],[j*3+sin(t)*3,7],[j*4,11]],c,1);break
 case 11:ctx.fillStyle=c;ctx.fillRect(-5,-7,10,14);ctx.fillStyle='#1f193c';ctx.fillRect(-4,-6,8,12);glyph(0,0,7,c,i);break
 case 12:for(let j=0;j<3;j++)local(0,0,j*PI/3,1,()=>poly([[-6,0],[6,0]],c));break
 case 13:ellipse(0,0,9,4,c);circle(0,0,3,c);circle(0,0,1,'#121127');break
 case 14:poly([[0,-10],[3,-5],[2,2],[0,8],[-3,1],[-4,-3]],c);poly([[0,-8],[0,10]],'#ccc0dd',.6);break
 default:circle(0,0,2,c)
 }
 })
}
const iconTypes=[3,3,1,6,2,13,12,3,11,1,7,5,3,2,3,1,13,5,1,9,3,2,4,3,1,1,10,8,14,1]
function aura(g,t,fg,index){
 const {id,c1,c2}=g
 if(!g.power)return
 const r=rng((mix.seed+index*217)^id),N=g.count
 t=t*g.speed/100
 ctx.save();ctx.globalAlpha*=Math.min(1,g.power/100);ctx.scale(g.radius/100,g.radius/100)
 const opacity=ctx.globalAlpha
 if(!fg){
 glow(0,0,158,c1,g.power/340)
 for(let j=0;j<g.rings;j++){
 const R=108+j*12,o=t*.19*(j%2?1:-1)
 ctx.save();ctx.globalAlpha*=1/(1+j*.35)
 if([2,7,14,25].includes(id)){
 const y=id===25?-71:-17
 glow(0,y,R*1.6,c1,.7);circle(0,y,R,id===7?'#8f172c':id===25?'#dce4ff':'#100f25');ellipse(0,y,R,R,c2,2)
 if(id===25)circle(20,y-12,R*.93,'#262445')
 else for(let h=0;h<64;h++)local(0,y,h*TAU/64,1,()=>poly([[0,-R],[0,-R-2-9*abs(sin(o*12+h*7))]],c2+'aa',1))
 }else if(id===17||id===11){
 ring(0,0,R+13,c2,o)
 if(id===11)for(const h of [t,t*.15])poly([[0,0],[R*cos(h),R*sin(h)]],c1,2.4)
 }else if([0,15,16].includes(id)){
 for(let h=0;h<32;h++)local(0,0,h*TAU/32,1,()=>{
 const height=20+27*sin(h*74+t*4)**2
 ctx.fillStyle=(h%3?c1:c2)+'8b';ctx.beginPath();ctx.moveTo(-12,-R*.69);ctx.quadraticCurveTo(-15,-R,10*sin(h+t),-R-height);ctx.quadraticCurveTo(0,-R,12,-R*.7);ctx.fill()
 })
 }else if([20,12,24,9].includes(id)){
 for(let h=0;h<18;h++){
 const path=[]
 for(let a=-160;a<=160;a+=4)path.push([a,56*sin(a*.017+t+o+h*.032)+h*2+10*sin(t*2+a*.06)-42])
 poly(path,(h%2?c2:c1)+(id===12?'bf':'35'),id===12?3:2.5)
 }
 }else if(id===1){
 for(let h=0;h<6;h++){const a=h*1.047+o;bolt(72*cos(a),72*sin(a),143*cos(a+.5),143*sin(a+.5),h%2?c2:c1,Math.floor(t*13)+h)}
 }else if(id===6||id===21){
 for(let h=0;h<20;h++)local(0,0,h*.314,1,()=>particle(2,0,-94,0,2+1.9*sin(h*4+t)**2,h%2?c1:c2,0,t))
 }else if([4,8,13,19].includes(id)||j)ellipse(0,0,R,50,c1+'bb',1,o+j)
 ctx.restore()
 }
 }
 let prev
 for(let i=0;i<N;i++){
 const offset=r(),h=r(),v=r(),size=.45+r()*1.14,c=i%3?c1:c2
 const flow=g.flow||([0,7,16,22,23,26,27].includes(id)?4:[3,6,18,28].includes(id)?5:id===14?6:id===9?3:1)
 const a=offset*TAU+t*(.38+v*.49)*(flow===2?-1:1)
 if((sin(a)>.8&&i%2===0)!==fg)continue
 const progress=(offset+t*(.1+v*.16))%1
 let R=(78+h*65)*(flow===3?.65+progress*.6:flow===6?1-progress:1)
 let x=cos(a)*R,y=sin(a)*R
 if(flow===4||flow===5){
 x=(h-.5)*274+sin(t*1.25+i)*18;y=(progress-.5)*300*(flow===4?-1:1)
 if(id===18)x-=y*.55
 }
 y+=g.gravity*.65*progress**2
 ctx.globalAlpha=opacity*(flow>=3?Math.max(.03,sin(progress*PI)):.55+v*.45)
 if(id===29&&prev&&Math.hypot(x-prev[0],y-prev[1])<136)poly([prev,[x,y]],c+'7c',.75)
 prev=[x,y]
 if(id===18)poly([[x,y],[x+10,y-18]],c+'70',1.25)
 if(id===12)circle(x,y,size*2,c1)
 if(mix.bloom&&i%(eco?5:2)===0)glow(x,y,size*(5+mix.bloom*.12),c,.5)
 const kind=g.shape||iconTypes[id],rot=[8,27,26,5].includes(id)?sin(a)*.25:a+PI/2
 for(let j=g.trails;j>0;j--){ctx.globalAlpha*=.8;circle(x+sin(a)*j*3,y-cos(a)*j*3,1.6-j*.13,c)}
 ctx.globalAlpha=opacity*(flow>=3?Math.max(.03,sin(progress*PI)):.85)
 particle(kind,x,y,rot,size*(id===19?1.8:1)*(g.power>100?1.24:1),c,i,t)
 }
 ctx.restore()
}
function motion(u,id){
 let x=-sin(TAU*u)*.46,y=0,rot=0,s=1,opacity=1
 const f=sin(PI*u)
 switch(id){
 case 0:y=.19*f;opacity=1-.92*f;s=1-.66*f;break
 case 1:y=-.25*f;rot=.48*sin(TAU*u);s=1-.91*f;break
 case 2:x=Math.round(x*6)/6;y=-abs(sin(TAU*u*3))*.11;break
 case 3:x=(u<.5?-1:1)*.52*f;s=1-f**8;break
 case 4:y=-.12*sin(2*TAU*u);break
 case 5:y=-.12*abs(sin(4*TAU*u));break
 case 6:s=1-.98*f**3;rot=TAU*u;break
 case 7:opacity=1-f**2;break
 case 8:y=-.3*f;break
 case 9:x=-.45*sin(TAU*u*2);break
 case 10:y=-.4*abs(sin(PI*3*u));rot=.23*sin(6*PI*u);break
 case 11:rot=TAU*2*u;y=-.13*f;break
 case 12:y=-.16*f;s=1+.22*f;break
 case 13:x=.34*sin(4*PI*u);rot=TAU*u;y=-.23*f;break
 case 14:y=.24*sin(TAU*u);rot=.38*sin(2*TAU*u);break
 }
 return {x,y,s,opacity,rot}
}
function moveFX(u,id,c){
 const amp=sin(u*PI)
 ctx.save();ctx.globalAlpha*=amp
 for(let i=0;i<30;i++){
 const a=i*TAU/30,v=motion(Math.max(0,u-i*.006),id)
 const x=(v.x-pos.x)*travel,y=(v.y-pos.y)*240
 if(id===0)glow(x,y+40,30,'#000012',.85)
 if(id===4||id===5||id===14)particle(id===5?6:id===14?3:1,x,y+50+10*sin(i*14),a,(30-i)*.075,id===5?'#8cffb4':c,i,phase)
 if(id===6)circle(120*cos(a)*amp,114*sin(a)*amp,3+i%9,'#171223')
 if(id===7)particle(7,133*cos(a)*amp,114*sin(a*3+phase)*amp,a,1.6,c,i,phase)
 if(id===8)circle(55*sin(i*18),71+8*sin(i),18,'#eceaff88')
 if(id===9&&!(i%5))ellipse(x,y,66,79,c+'aa',1.8)
 if(id===11)glow(90*cos(a),90*sin(a),23,i%2?'#ff8141':'#ffd765')
 if(id===12&&!(i%3))particle(2,89*cos(a),89*sin(a),a,2.4,c,i,phase)
 if(id===13)ellipse(0,0,106,28,c+'66',1,a)
 if(id===10)circle(64*cos(a),90+8*sin(a),1.6,c)
 }
 if(id===1)poly([[-95,-45],[110,-19],[-50,43],[-35,3]],'#fff4dc')
 if(id===2)bolt(-180,12,180,-25,c,phase*18)
 if(id===3)for(const d of [-1,1])ellipse((d*.52-pos.x)*travel,0,28,110,c,4)
 if(id===14)poly([[0,27],[-180,105],[-12,-23]],'#ff965981')
 ctx.restore()
}
function summon(u,id,c){
 const a=sin(PI*u),z=ease(u/.62),b=clamp((u-.56)/.44)
 ctx.save();ctx.globalAlpha*=a
 glow(0,0,160,c,.85)
 if(id===0){glow(0,-255*(1-z),83,'#ffcf74');poly([[-5,0],[24,-300],[-28,-300]],'#ffd4a478')}
 if(id===1)for(const d of [-1,1])for(let i=0;i<8;i++)ellipse(d*90*(1-z),0,58+i*3,130+i*3,c+'aa',1.8,d*.5)
 if(id===2){ring(0,0,137,c,phase);ring(0,0,102,'#ffffdd',-phase)}
 if(id===3){for(let i=0;i<30;i++)local(0,0,i*TAU/30,1,()=>poly([[0,0],[6,-250],[-5,-250]],'#ffcf7e96'))}
 if(id===4)for(let i=0;i<12;i++)local(0,0,i*TAU/12+phase*.4,1,()=>{ctx.fillStyle='#ff98db80';ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-55,-65*a,-30,-112,0,-146*a);ctx.bezierCurveTo(30,-112,55,-65*a,0,0);ctx.fill()})
 if(id===5)for(let i=0;i<16;i++)local(0,0,i*TAU/16,1,()=>particle(2,0,-48-b*215,0,7,'#96fcff',i,phase))
 if(id===6)for(let j=-2;j<3;j++){circle(j*62,-80*a,40,'#121027');for(const d of [-1,1])ellipse(j*62+d*10,-80*a,5,2,'#de7afe',3)}
 if(id===7){ring(0,0,144,'#ffdb9c',-u*5);bolt(-3,-206,4,162,c,phase*19)}
 if(id===8)for(let i=0;i<6;i++)ellipse(0,0,93+i*16,22+i*5,c,2,phase*.83+i*.52)
 if(id===9)for(let j=-4;j<=4;j++)poly([[j*19,-330],[j*18,115]],j%2?c+'af':'#fffce49a',9)
 for(let i=0;i<76;i++){
 const w=i*2.4+u*(id===8?10:1),R=(b?b:1-z)*(110+i*1.63)+8
 spark(R*cos(w),R*sin(w),2+i%6,i%2?c:'#ffffff')
 }
 ellipse(0,0,247*b,247*b,c,2);ctx.restore()
}

 function flower(x,y,z,c,t){
  local(x,y,t,z,()=>{for(let j=0;j<5;j++)circle(5*cos(j*TAU/5),5*sin(j*TAU/5),3.7,c);circle(0,0,2,'#ffeeb1')})
 }
 function book(x,y,z,c,t){
  local(x,y,t,z,()=>{for(let d of [-1,1]){
   poly([[0,-6],[d*11,-10],[d*13,5],[0,9]],c)
   for(let j=0;j<3;j++)poly([[d*2,j*3-3],[d*9,j*3-6]],'#865341',.7)
  }})
 }
 function cracks(z,c){
  for(let j=0;j<10;j++)local(0,69,0,z,()=>{
   let a=j*TAU/10
   poly(Array.from({length:7},(_,i)=>[cos(a)*i*25+sin(i*4+j)*7, sin(a)*i*9+cos(i+j)*4]),c,1.8)
  })
 }
 function shade(x,y,z,t,c='#9f8cff',eyes=true){
  local(x,y,0,z,()=>{
   poly([[-31,27],[-23,-33],[-10,-19],[13,-19],[24,-38],[27,11],[39,31],[0,25]],'#0c0921')
   if(eyes)for(let d of [-1,1]){glow(d*9,-4,11,c,.6);poly([[d*4,-3],[d*16,-7],[d*11,0]],c)}
   poly([[1,10],[21,17],[34,-1+6*sin(t)]],'#151028',7)
  })
 }
 function portal(t,world){
  const sky=['#171f47','#3a223a','#4e182c','#464074','#191038'][world]
  const grad=ctx.createLinearGradient(0,-200,0,180);grad.addColorStop(0,sky);grad.addColorStop(.7,['#406891','#915144','#bc5753','#ac95cc','#624db2'][world]);grad.addColorStop(1,'#0c1225')
  ctx.fillStyle=grad;ctx.fillRect(-220,-220,440,440)
  glow(-92,-76,98,'#ffdea6',.55);circle(-92,-76,24,'#ffe8bf')
  const rand=rng(k.seed%10000)
  for(let i=0;i<78;i++){
   let x=rand()*410-205,y=rand()*300-190
   spark(x,y,1+sin(i+t),'#fcf2dc')
   if(world===0)poly([[x,64+i*1.9],[x+cos(i+t)*16,64+i*1.9]],i%4?'#b9eeff66':'#ffe19f9e',1)
   if(world===1&&i<32)book(x,y+sin(t+i)*11,rand()+.48,'#ffdea4',.43*sin(i+t))
   if(world===2){let y=53+rand()*138;poly([[x,y],[x-3,y+26]],'#151d2b',1.5);flower(x,y,rand()+.42,i%2?'#ff5655':'#98142c',t*.31)}
   if(world===3&&i<17)circle(x,36+sin(t*.6+i)*22,26+rand()*23,'#faf0ff55')
   if(world===4&&i<24)particle(2,x,y+21*sin(t+i),t+i,1+rand()*3,'#9b95fa',i,t)
  }
  if(world===3)for(let d of [-1,1])for(let i=0;i<3;i++)local(d*(99+i*45),58, d*(.08+i*.19),1,()=>{
   let y=-142+34*i
   poly([[-13,0],[-10,y],[9,y+7],[14,0]],'#3a3b63');poly([[-17,y],[17,y]],'#eddaa7',6)
  })
 }
 function realmFX(t,w){
  portal(t,w)
  for(let i=0;i<47;i++)particle([1,5,6,3,2][w],(i*53+t*14)%400-200,((i*137+t*(w===4?-23:19))%400+400)%400-200,t+i,.72,['#c4f6ff','#ffd280','#ff4039','#fff1d8','#cf93ff'][w],i,t)
 }
 function detail(t,kind){
  if(kind===0)for(let i=0;i<3;i++)local(112*cos(i*2+t*.9),100-((i*61+t*34)%190),0,1,()=>{particle(10,0,0,0,2,ink,i,t);circle(-4,0,1.5,'white');circle(4,0,1.5,'white')})
  if(kind===1)bolt(45*sin(t*3),0,115*sin(t*6),87,color,Math.floor(t*15))
  if(kind===3)for(let j=0;j<7;j++)flower(122*cos(t+j),119*sin(t+j),.71,ink,t+j)
  if(kind===4)for(let i=0;i<8;i++)local(112*cos(i+t),95*sin(t+i),t+i,1,()=>poly([[-7,-1],[-1,-10],[7,-4],[9,5],[-4,9]],i%2?'#927e85':'#634d71'))
  if(kind===5)for(let i=0;i<6;i++)local(113*cos(i*1.047+t*.15),109*sin(i*1.047+t*.15),0,1,()=>{ctx.scale(1,.05+.95*abs(sin(t+i)));particle(13,0,0,0,2.1,color,i,t)})
  if(kind===6)for(let j=0;j<13;j++){const f=(t*.42+j*.23)%1;particle(2,18*j-108,93+sin(j)*9,-.6+j*.11,f<.86?f*3:.4,ink,j,t);if(f>.86)for(let q=0;q<4;q++)particle(2,18*j-108+sin(q)*34,77-(f-.86)*140,q,.6,color,j,t)}
  if(kind===7)for(let i=0;i<15;i++)glow(99*cos(i+t*.5),108-(t*32+i*27)%236,32,'#bc1234',.44)
  if(kind===8)for(let i=0;i<4;i++)book(112*cos(i*1.57+t),104*sin(i*1.57+t),1.02,color,.35*sin(i+t))
  if(kind===9)for(let i=0;i<3;i++){let x=160-(t*114+i*113)%320;poly([[x,-.74*x-60],[x+47,-.74*x-91]],'#ebebffb6',1.5);spark(x,-.74*x-60,4,'#fff')}
  if(kind===10){const u=Math.max(0,sin(t*.85));particle(7,44+66*u,-54-32*sin(u*3),0,2.3,color,0,t)}
  if(kind===12)for(let j=0;j<4;j++)local(0,0,t*.32+j*1.57,1,()=>{ctx.beginPath();ctx.arc(0,0,98+j*7,0,.2+1.74*abs(sin(t+j)));ctx.strokeStyle='#100e19';ctx.lineWidth=7-j;ctx.stroke()})
  if(kind===13)for(let j=0;j<8;j++){let x=110*cos(t+j*.785),y=108*sin(t+j*.785);particle(2,x,y,t+j,2.4,color,j,t);poly([[x,y],[x*1.6,y*1.6]],['#ff88ab','#9dfeff','#ecdbff'][j%3],1.3)}
  if(kind===14)for(let i=0;i<17;i++){let a=t*.22+i,r=160-((t*61+i*32)%130);poly([[r*cos(a),r*sin(a)],[(r+12)*cos(a),(r+12)*sin(a)]],'#ddd9ff90',1.2)}
  if(kind===16){
   ctx.save();ctx.setLineDash([12,6]);ctx.lineDashOffset=-t*21;ellipse(0,0,119,119,color,1);ctx.restore()
   for(let j=0;j<Math.floor(t*5)%27;j++)glyph(133*cos(j*.24),133*sin(j*.24),11,color,j)
   for(let j=0;j<4;j++)ellipse(0,j*15,146,34,'#ecd78a55',.85,.32*sin(t+j))
   if(t%12>9)glow(0,0,190,'#ffecb3',sin((t%12-9)*PI/3)*.65)
  }
 }
 // The rear and front halves of each orbit share one projection.
 function curve(d,c,w=1,fill=false){
  const path=new Path2D(d);if(fill){ctx.fillStyle=c;ctx.fill(path)}else{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke(path)}
 }
 function silk(x,y,X,Y,...colors){
  const g=ctx.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 const dustSeed=rng(k.seed^5381),dust=Array.from({length:190},()=>[dustSeed()*390-195,dustSeed(),dustSeed()])
 function glitter(t,mode){
  for(const [x,p,r] of dust){
   let y=190-((p*390+t*(3+11*r))%390)
   const a=.5+.46*sin(t*1.6+x)
   ctx.save();ctx.globalAlpha*=a
   const c=mode===4?'#ffaf70':mode===2?'#fffaff':'#ffe0b6'
   if(r>.93){glow(x,y,10,c,.45);spark(x,y,2+r*2,c)}
   else circle(x+4*sin(t+p*12),y,.18+r*.85,c)
   ctx.restore()
  }
 }
 function orrery(t,front){
  const gold=silk(-120,-75,125,75,'#bd758a','#ffdfab','#fff8ee','#f69c82','#ffe3aa')
  if(!front){
   glow(0,0,186,'#703abc',.57);glitter(t,1)
   local(0,0,t*.043,1,()=>{
    for(const r of [131,135,156]){ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.strokeStyle='#ffcfad99';ctx.lineWidth=.48;ctx.stroke()}
    for(let i=0;i<96;i++)local(0,0,i*PI/48,1,()=>{
     poly([[0,132],[0,i%4?134:139]],gold,.66)
     if(i%12===0){
      curve('M0 -155 L110 -110 L155 0 M-110 -110 H110 M-6 -136 L0 -146 L6 -136 L0 -126Z','#fbd5ac88',.55)
      circle(0,-136,2.1,gold);spark(0,-156,5,gold)
     }
    })
   })
  }
  for(let j=0;j<3;j++){
   const h=.29+.13*sin(t*.71+j+py),a=j*PI/3+px*.47+.19*sin(t*.3),r=115-j*8
   local(0,0,a,1,()=>{
    const point=v=>[r*cos(v),r*h*sin(v)]
    for(let n=0;n<3;n++){
     ctx.beginPath();ctx.ellipse(0,0,r+n*1.65,r*h+n*1.3,0,front?0:PI,front?PI:TAU)
     ctx.strokeStyle=n?'#ffac9980':gold;ctx.lineWidth=n?.55:1.55;ctx.stroke()
    }
    for(let m=0;m<18;m++){
     const v=t*(.54+j*.1)+j+m*TAU/18
     if((sin(v)>0)!==front)continue
     const [x,y]=point(v)
     if(!m){glow(x,y,27,'#ffa567',.93);circle(x,y,6,silk(x-3,y-5,x+4,y+6,'#fff','#ffb768','#963946'));spark(x-2,y-2,4,'#fff')}
     else circle(x,y,m%3?.83:1.7,gold)
    }
   })
  }
 }
 function elixir(t,front){
  const glass='M-29 -123 L-29 -88 C-29 -70 -108 -68 -108 22 A108 107 0 1 0 108 22 C108 -68 29 -70 29 -88 L29 -123Z'
  if(!front){
   glow(0,8,194,'#f8dbff',.88);glitter(t,2)
   oval(0,147,82,6,'#62549961',0)
   curve(glass,silk(-114,0,112,0,'#786ec6','#effbff','#c6bdff','#dad8ff','#9281de'),1,true)
   curve(glass,'#353375',2.4)
   ctx.save();ctx.clip(new Path2D(glass))
   const wave=10*sin(t)+py*9
   curve('M-117 12 Q-55 '+(-24+wave)+' 0 7T120 6V160H-120Z',silk(0,-5,0,135,'#eba6fc','#ad88f4','#6957cf','#43397d'),1,true)
   glow(18,70,94,'#ffb3ea',.84)
   curve('M-117 12 Q-55 '+(-24+wave)+' 0 7T120 6','#fff0ff',1.45)
   for(let j=0;j<52;j++){
    const y=137-((t*(7+j%7)+j*61)%138),x=93*sin(j*77)+3*cos(t+j)
    if(j%8===0)spark(x,y,4,'#fffdee')
    else circle(x,y,.5+j%3*.45,'#fffaf1')
   }
   ctx.restore()
   const cork=silk(-24,0,24,0,'#514694','#9795ec','#7976db','#50468c')
   curve('M-23 -143H23L19 -114Q0 -108 -19 -114Z',cork,1,true)
   oval(0,-143,23,5,'#c7c4ff',0)
   curve('M-33 -126 Q0 -117 33 -126 L33 -113Q0 -103 -33 -113Z','#eeedff',2,true)
   curve('M-33 -126 Q0 -117 33 -126 L33 -113Q0 -103 -33 -113Z','#433783',1.7)
   oval(0,-126,33,5,'#b3aafa',0)
  }else{
   curve('M-95 34 C-104 -11 -78 -43 -58 -53 M-49 -59 l3 -2','#fff',6)
   curve('M101 12 Q105 75 55 105 M-91 57 Q-82 82 -63 94 M-23 -104V-90','#fffaff',2.1)
   curve('M-76 86Q-32 145 43 112','#ffaaea',2)
   for(let j=0;j<8;j++){
    const x=83*sin(j*34+t*.15),y=112-((t*13+j*38)%94)
    if(x*x+(y-22)**2<9600){circle(x,y,3,'#ffffff4d');circle(x-1,y-1,1,'white')}
   }
   spark(104,-54,9+sin(t)*3,'#fff');spark(-74,-102,6,'white')
  }
 }
 function boss(u){
  const z=clamp(u*6)*clamp((1-u)*7),fall=clamp((u-.73)*6)
  ctx.save();ctx.globalAlpha*=z
  glow(0,-28,198,'#ff4526',.72);glitter(phase*2,4)
  local(0,fall*58+sin(phase)*2,0,1-.56*fall,()=>{
   glow(0,-27,126,'#ff9955',.89)
   circle(0,-27,85,'#ffdda0');circle(0,-27,83,'#360e25')
   for(const d of [-1,1])local(0,0,0,1,()=>{
    ctx.scale(d,1)
    const hide=silk(-4,0,91,-41,'#070717','#100d20','#2c152c','#9e3540')
    const outline='M-1 -67 Q22 -70 30 -61 C70 -89 83 -112 76 -132 Q117 -107 73 -35 L99 -49 L84 -20 L111 -25 Q101 -9 83 0 Q142 16 167 91 L119 70 L146 109 L-1 116Z'
    curve(outline,hide,1,true);curve(outline.slice(0,outline.indexOf(' L119')),'#ffac71',1.2)
    curve('M43 -59 Q84 -95 81 -121 Q99 -84 61 -42Z','#511c32',1,true)
    for(let m=0;m<8;m++)curve('M'+(17+m*8)+' 5 q28 8 45 '+(60+m*3),'#d3453924',1.6)
    const eye='M12 -16 Q34 -22 67 -42 Q51 -9 12 -16Z'
    ctx.shadowColor='#ff4315';ctx.shadowBlur=23;curve(eye,'#ff7945',1,true)
    curve('M16 -17Q42 -24 59 -35Q40 -15 16 -17Z','#ffefb5',1,true)
    ctx.shadowBlur=0;oval(39,-24,1.7,6,'#60152a',.28)
   })
   spark(0,-52,10,'#ffc079')
  })
  for(let j=0;j<18;j++)oval(137*sin(j*47+phase*.14),96+j*3,90,8,'#100d1c77',.12*sin(j))
  glow(0,84,53,'#e57648',.6)
  ctx.fillStyle='#481729';ctx.fillRect(-114,-123,228,7);ctx.fillStyle='#fa5264';ctx.fillRect(-114,-123,228*(u<.73?1:clamp(1-(u-.73)*11)),7)
  ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffddb7';ctx.fillText(_t('DER UNERMESSLICHE   ·   ST. 999'),0,-131)
  ctx.restore()
 }
 function personal(t){
  if(persona===0)for(let i=0;i<2;i++)ellipse(0,78,94+18*sin(t+i),19+6*sin(t+i),color+'91',1)
  if(persona===1)for(let i=0;i<4;i++)spark((98+px*31)*sin(t*1.52+i*33),94*sin(i+t*2.7),4,color)
  if(persona===2)for(let i=0;i<12;i++){let y=79-(t*76+i*28)%184,x=86*cos(i*23);poly([[x-4,y],[x+5,y],[x+4*sin(t*4+i),y-23]],ink+'b0')}
  if(persona===3&&sin(t*8+sin(t*19))>.2)bolt(-80,36,90*cos(t*4),-108,color,Math.floor(t*13))
  if(persona===4)ellipse(0,0,hover?47:97,hover?29:103,color+'78',1)
  if(persona===5)for(let i=0;i<5;i++){let x=96*cos(i+t),y=82*sin(t*1.4+i*.86);particle(4,x,y,0,2.1+sin(t+i),color,i,t)}
 }
 function accessories(t){
  const {wing:w,floor:f,sat:s}=look
  if(w>=0)for(let d of [-1,1])local(24*d,4,d*sin(t*2)*.11,1,()=>{
   ctx.scale(d,1)
   for(let j=0;j<6;j++)local(0,0,.193*j,1-j*.044,()=>{
    const c=['#8cacca','#f7f0dc','#962453','#65e9ff'][w]
    poly([[0,15],[47,-45],[110,-85],[w===2?72:89,-39],[23,18]],j%2?c:c+'c7')
    poly([[12,10],[98,-72]],'#fffcd884',1.6)
    if(w===0)circle(63,-36,3,'#514c54')
    if(w===3)particle(2,89,-58,.65,2,'#deeeff',j,t)
   })
  })
  if(f===0)local(0,78,0,1,()=>{ctx.scale(1,.24);ring(0,0,119,color,t*.45)})
  if(f===1)for(let j=0;j<14;j++)flower(98*cos(j*.45),77+19*sin(j*.45),.86,'#ffb5a3',t)
  if(f===2)cracks(.87,ink)
  if(s>=0)for(let j=0;j<3;j++){
   let x=103*cos(t+j*2.094),y=72*sin(t+j*2.094)
   if(s===2)book(x,y,1.36,'#fff2c8',.32*sin(j+t))
   else if(s===1){circle(x,y,10,'#ffeb99');circle(x+5,y-3,8,'#352951')}
   else particle(s===0?9:10,x,y,.3*sin(t+j),2.16,color,j,t)
  }
 }
 function gesture(j,u){
  const up=sin(PI*u)
  ctx.save();ctx.globalAlpha*=clamp(up*4)
  if(j===0)for(let i=0;i<3;i++){ctx.font=(12+i*4)+'px serif';ctx.fillStyle='#ddf2ff';ctx.fillText('z',40+i*12,-46-i*15-12*up)}
  if([1,11,12].includes(j)){book(0,35,2.48,'#ffe8b1',-.04)
   if(j===11)poly([[4+18*sin(u*28),32],[37,1]],'#9b582d',3)
   if(j===12){ctx.fillStyle='#fff9de';ctx.font='bold 28px serif';ctx.fillText(u<.61?'?':'!',48,-48)}}
  if(j===2)particle(9,65,6,sin(u*22)*1.49+PI,4.33,'#deedff',2,phase)
  if(j===3)particle(7,74*cos(u*8),-51+36*sin(u*17),0,2.55,'#8fe7ce',4,phase)
  if(j===4)shade(-54,50,1,phase)
  if(j===5||j===7){const x=j===7?px*74:73*cos(u*10),y=j===7?py*74:49*sin(u*10);glow(x,y,18,color);spark(x,y,7,color);circle(x*.72,y*.72,9,'#ffdfaf')}
  if(j===6)for(let d of [-1,1]){circle(d*20,-1+20*(1-up),14,'#946243');circle(d*20,-3+20*(1-up),13,'#fff2d6')}
  if(j===8)for(let d of [-1,1]){let y=-43-up*35;circle(23*d-3,y,4,'#ff98ad');circle(23*d+3,y,4,'#ff98ad');poly([[23*d-7,y],[23*d+7,y],[23*d,y+10]],'#ff98ad')}
  if(j===9)particle(2,20*sin(u*14),29+5*cos(u*21),sin(u*14),2.5,'#ffce5e',1,phase)
  if(j===10)particle(2,64,-up*53,phase,3,'#7eeaff',2,phase)
  if(j===13)for(let i=0;i<15;i++)spark(100*cos(i*31)*up,-100*up+80*sin(i),4,'#ffdf67')
  if(j===14){for(let d of [-1,1])ellipse(d*21,-5,17,14,'#edbb6a',3);poly([[-5,-6],[5,-6]],'#edbb6a',2)}
  if(j===15){ellipse(50,34,11,9,'#ffeab6',4);poly([[20,22],[49,22],[46,46],[23,46]],'#ffdd94');for(let i=0;i<3;i++)circle(29+i*6,7+5*sin(phase*6+i),3,'#eee9d9b0')}
  ctx.restore()
 }
 function start(name,value=0){
  if(paused)pause()
  scene=name;started=time();action=value;nextIdle=started+lengths[name]+7
  if(name==='wake'){drawn=-1;redraw(Math.max(1,level-1))}
  if(options.audio?.()&&name!=='act')audio(look.sound)
 }
 function pause(){area.classList?.toggle?.('fxPause',!paused);if(paused){at=(performance.now()-baseTime)/1000-freeze;paused=false}else{freeze=time();paused=true}}
 const screen=(c)=>{ctx=c;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,res,res);ctx.setTransform(res/400,0,0,res/400,res/2,res/2);ctx.globalAlpha=1}
 function frame(now){
  if(!area.isConnected){raf=0;return}
  raf=requestAnimationFrame(frame)
  if(options.album&&area.getBoundingClientRect){const r=area.getBoundingClientRect();if(r.bottom<0||r.top>window.innerHeight)return}
  if((paused&&last)||now-last<(eco?49:32)||document.hidden)return
  const modal=typeof document.querySelectorAll==='function'?[...document.querySelectorAll('dialog[open]')].at(-1):null
  if(modal&&!modal.contains(area)&&!modal.contains(area.getRootNode?.().host||null))return
  if(options.quiet&&!scene){cancelAnimationFrame(raf);raf=0;return}
  last=now
  const t=time();phase=t
  if(scene&&t-started>lengths[scene]){scene='';redraw(level)}
  
  if(!scene&&t>nextBoss&&spec===4&&!reduced){nextBoss=t+34;start('boss')}
  if(!options.album&&!scene&&t>nextIdle&&!reduced&&!options.quiet)start('act',Math.floor(Math.random()*6))
  const u=scene?clamp((t-started)/lengths[scene]):0,b=sin(u*PI),wake=scene==='wake',bossing=scene==='boss',walking=scene==='walk',act=scene==='act'
  const sp=scene==='special'?action:spec
  const cinemaOn=!eco&&!options.quiet&&(!scene||scene==='special'||bossing||act)&&[1,2,4].includes(sp)
  let x=0,y=0,z=1,angle=0,opacity=1,filter=genes,clip='',pixel=false,artStyle=''
  const moving=options.moving?.()||false,step=walking?u:moving?((t-motionAt)%1.3)/1.3:0
  if(!moving)motionAt=t
  screen(aCtx)
  if(!field&&!cinemaOn&&(scene==='realm'||(tier>=5&&(!eco||hover))||look.world>=0)){
   ctx.save();ctx.globalAlpha=scene==='realm'?clamp(b*4):eco?.15:.47
   realmFX(t,dim);ctx.restore()
  }
  const stage=area.closest('.pedestal,.fxStage')
  if(stage){
   stage.classList.toggle('fxGrey',id===14)
   stage.setAttribute('data-film',cinemaOn?sp:'')
   const reveal=scene==='realm'||(bossing&&!cinemaOn)
   stage.classList.toggle('fxBeyond',reveal)
   stage.style.setProperty('--fxDepth',reveal?clamp(b*4):0)
   stage.style.setProperty('--fxSky',bossing?'#410e28':['#173775','#723958','#9b1334','#7879ac','#423474'][dim])
  }
  if(!field&&!cinemaOn&&tier>=5&&(!eco||hover)&&!bossing){
   for(let j=0;j<20;j++){
    const a=TAU*j/20,dist=100+18*sin(t*1.23+a*3)
    const wind=persona===3?sin(6*t+j)*9:4*sin(t*1.5+j)
    particle([1,5,6,3,2][dim],(dist+wind)*cos(a+t*.19),dist*sin(a+t*.19),a+t,.54,color,j,t)
   }
  }
  if(!field&&!cinemaOn&&tier>=4){
   glow(0,66,136+25*sin(t),color,.24)
   if(!reduced){y-=5+5*sin(t*1.65);filter+=' brightness('+(1.08+.11*sin(t*1.3))+')'}
  }
  if(!field&&!cinemaOn&&!bossing&&tier>=3){ring(0,0,113,color+'',t*.13,12);particle(2,105*cos(t),94*sin(t),t,1.78,color,4,t)}
  if(!field&&tier===1)for(let i=0;i<5;i++)spark(71*sin(t+i),72-((t*22+i*33)%159),2.6,color)
  if(bossing){boss(u);z=1-.6*clamp(b*3);y=62*clamp(b*3);if(u>.7&&u<.87){angle=sin(u*79)*.35;y-=abs(sin(u*39))*15}}
  if(!bossing){
   if(!field&&!cinemaOn&&id>=0){
    ctx.save()
    if(persona===4&&hover)ctx.scale(.53,.53)
    if(id===14)filter+=' grayscale(.94)'
    if(id===15){ctx.fillStyle='#100b28c2';ctx.beginPath();ctx.ellipse(0,65,134,41,0,0,TAU);ctx.fill()
     for(let j=0;j<3;j++)shade(-94+j*94,57+16*sin(t+j),.68+.21*sin(t+j),t)}
    else {aura(effect,t*[.52,1,1.13,1.41,.7,1.08][persona],false,0);detail(t,id)}
    ctx.restore()
   }
   if(!field&&!cinemaOn&&(id>=0||tier>=1))personal(t)
   if(scene==='legion'||(id===15&&wake))for(let j=0;j<13;j++)shade((j%7-3)*45,82-b*(j<7?154:107),b*(j<7?.87:1.04),t+j)
   accessories(t)
   if(sp===0){
    pixel=t%5>2.65
    for(let j=0;j<19;j++){ctx.fillStyle=j%2?color:ink;ctx.fillRect(46+((t*38+j*17)%90),sin(j*38+t)*76,6,6)}
    const eat=1-((t/2)%1);ctx.fillStyle='#ffee87';ctx.fillRect(114*eat,8-50*eat,10,10)
   }
   if(cinemaOn&&sp===1){orrery(t,false);z=.79;y=sin(t*1.6)*5-8;angle=px*.09}
   if(cinemaOn&&sp===2){elixir(t,false);z=.69;y=9+sin(t*1.4)*6;angle=sin(t*.72)*.08}
   if(cinemaOn&&sp===4){glitter(t,4);glow(0,50,128,'#fc5d38',.55)}
   if(sp===3){
    const j=Math.floor(t/2)%7
    artStyle=['Bleistift','Aquarell','Tusche','Pixel','Neon','Konstruktion','Sternbild'][j]
    filter+=[' grayscale(1) contrast(1.7)',' saturate(.72) blur(.8px)',' grayscale(1) contrast(4)','', ' hue-rotate(119deg) contrast(1.6) drop-shadow(0 0 7px cyan)',' sepia(1) hue-rotate(157deg) contrast(1.7)',' brightness(.45)'][j]
    pixel=j===3;const v=t%2
    clip='inset(0 0 '+(100*clamp(1-Math.min(v,2-v)*3))+'% 0)'
    if(j===5)for(let i=-6;i<=6;i++){poly([[-109,i*18],[109,i*18]],'#9af5ff77',1);poly([[i*18,-109],[i*18,109]],'#9af5ff77',1)}
   }
   if(sp===5){
    const q=t%12
    x+=q<6?px*42:q<9?96+5*sin(q*15):-95;y+=q<6?py*22:sin(q*3)*11
    if(q>9)clip='inset(0 0 0 36%)'
    if(q>6&&q<9){for(let j=0;j<3;j++)ellipse(146,0,5+j*7+4*sin(q*14),5+j*7,'#ffe5ae',1)}
   }
  }
  if(scene==='spawn') {summon(u,Math.max(0,look.spawn),color);z*=ease(u/.69);opacity=clamp(u*3);if(look.spawn===0)y-=(1-ease(u/.62))*147}
  if(wake){
   const f=clamp((u-.12)*4)*clamp((1-u)*6)
   y-=26*f
   for(let j=0;j<38;j++){let v=(u*2+j*.23)%1;spark(112*cos(j)*v,81-v*184,4*b,color)}
   if(u>.3)glow(0,0,45+96*b,color,b*.82)
   if(u>.44)cracks(b,ink)
   if(u>.56)ellipse(0,16,(u-.56)*640,(u-.56)*397,color,3*b)
   if(u>.71){redraw(level);z+=.18*sin((u-.71)*PI/.29)}
  }
  if(step>0&&(look.travel>=0||walking)){
   pos=motion(step,Math.max(0,look.travel));if(look.travel>=0)moveFX(step,look.travel,color)
   x+=walking?pos.x*travel:0;y+=pos.y*180;z*=pos.s;angle+=pos.rot;opacity*=pos.opacity
  }
  if(act){
   if(action===0){angle=-.31*b;y+=17*b;for(const e of eyes)e.style.scale='1 '+(1-.94*clamp(b*3))}
   if(action===4||action===13)y-=abs(sin(4*PI*u))*18*b
   if(action===3||action===5||action===9)angle+=.17*sin(u*17)
   if(action===7)x+=px*29*b
   if(action===8)z-=.12*b
  }
  if(id===11)x+=15*sin(t*1.8)
  if(sp===0&&t%2>1.75){angle+=.14*sin(t*22);z*=.95}
  if(sp===2&&Math.floor(t/120)%2)x+=12*sin(t*.71)
  if(tier===2&&!moving&&!act)y+=sin(t*1.4)*1.5
  if(look.travel===9&&step>0&&id!==11){
   const here=motion(step,9),future=motion(Math.min(1,step+.11),9)
   traces[0].style.translate=((future.x-(walking?0:here.x))*82)+'% 0'
  }
  if(tier===1&&!reduced)angle+=.085*sin(t*2.4+k.seed)*Math.max(0,sin(.69*t))
  if(field&&!bossing){
   ctx.save();ctx.translate(x,y);mantle(ctx,id,t,false,moving,reduced,k.seed);ctx.restore()
   filter+=' drop-shadow(0 0 5px '+(id===4?'#a675ffab':'#ffe79595')+')'
  }
  const transform='translate('+x/2+'%,'+y/2+'%) rotate('+angle+'rad) scale('+z+')'
  history.unshift(transform);history.length=Math.min(22,history.length)
  traces.forEach((v,j)=>{v.style.transform=history[(j+1)*6]||transform;v.style.opacity=id===11?.23-j*.05:step>0?.16:0})
  body.style.transform=transform;body.style.filter=filter.trim()||'none';body.style.clipPath=clip
  body.style.opacity=pixel&&raster?0:opacity
  if(!act||action!==0)for(const e of eyes)e.style.scale=''
  if(sp===5)for(const e of eyes)e.style.translate=px*4+'px '+py*3+'px'
  if(sp===5&&options.status)options.status.style.transform='translateY('+(-11*Math.max(0,sin(t*3)))+'px)'
  body.style.setProperty('--dx',(px*4)+'px');body.style.setProperty('--dy',(py*2.5)+'px')
  screen(bCtx)
  if(field&&!bossing){ctx.save();ctx.translate(x,y);mantle(ctx,id,t,true,moving,reduced,k.seed);ctx.restore()}
  if(cinemaOn&&sp===1)orrery(t,true)
  if(cinemaOn&&sp===2)elixir(t,true)
  if(pixel&&raster){ctx.imageSmoothingEnabled=false;ctx.drawImage(raster,-100,-100,200,200)}
  if(walking&&look.trail>=0)for(let i=0;i<18;i++){
   const a=motion(Math.max(0,step-i*.015),Math.max(0,look.travel))
   const x=a.x*travel,y=a.y*180+65
   particle([6,3,1,12][look.trail],x,y,t+i,(18-i)*.084,['#9bec81','#a099a0','#fff3ad','#bdefff'][look.trail],i,t)
  }
  if(sp===0&&t%5>1.8&&raster)ctx.drawImage(raster,0,10,32,3,-80,-38,200,19)
  if(sp===3&&artStyle==='Sternbild'){
   let points=Array.from({length:14},(_,j)=>[sin(17*j)*56,cos(19*j)*72]);poly(points,color,1);points.forEach(([x,y])=>spark(x,y,4,'#fff'))
  }
  if(wake&&u>.56&&u<.81)glow(0,5,148,'#fff9ec',sin((u-.56)*PI/.25))
  if(bossing&&u>.7&&u<.9){const v=(u-.7)*5;ellipse(0,99,10+124*v,5+18*v,'#ffecbc',2*(1-v));glow(0,54,104,'#ffd9a8',sin(v*PI))}
  if(act)gesture(action,u)
  if(!field&&!cinemaOn&&id>=0&&id<15&&!bossing&&!(persona===4&&hover))aura(effect,t*[.52,1,1.13,1.41,.7,1.08][persona],true,0)
  if(options.status)options.status.textContent=wake?m(['Funken','Schweben','Verdichtung','Risse','Druckwelle','Verwandlung','Ruhe'][Math.min(6,Math.floor(u*7))]):bossing?m('Der falsche Boss'):scene==='realm'?realms[dim]:act?acts[action]:m(artStyle||'')
  if(reduced&&!scene&&!moving&&!hover){cancelAnimationFrame(raf);raf=0}
 }
 function run(){if(!raf)raf=requestAnimationFrame(frame)}
 function play(name,v=0){start(name,v);run()}
 area.onpointermove=e=>{
  const r=area.getBoundingClientRect();px=clamp((e.clientX-r.left)/r.width)*2-1;py=clamp((e.clientY-r.top)/r.height)*2-1;hover=true
  if(py<-.27&&time()-follow>4&&!scene){follow=time();play('act',8)}
  run()
 }
 area.onpointerleave=()=>{hover=false;px=py=0;run()}
 let taps=0
 area.onclick=e=>{e.stopPropagation();
  if(options.album){play('act',13);return}
  if(!test&&!options.quiet&&look.sound>=0)audio(look.sound)
  if(spec===4)play('boss')
  else if(tier>=5||look.world>=0)play('realm')
  else play('act',6+taps++%5)
 }
 if(field){
  const sheet=texture(id===4?'./werkstatt/black-hole.png':'./werkstatt/star-fall.png')
  if(!sheet.width)sheet.addEventListener?.('load',()=>{if(area.isConnected){last=0;run()}},{once:true})
 }
 if(options.event)play(options.event)
 else if(look.spawn>=0&&!test&&!reduced)play('spawn')
 run()
 return {aura:id,age:time,play,pause,stop:()=>{cancelAnimationFrame(raf);raf=0},step:run}
}
function trail(grid,x,y,k,state){
 const conf=state.forge.looks?.[k.seed]||{},slot=conf.trail??-1,id=conf.travel??-1
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 if(slot<0&&id<0&&rank(k)<2&&conf.aura!==15)return
 const mark=node('fxTrail',slot>=0?['❧','•','✦','❄'][slot]:['◉','➤','ϟ','◯','✧','❀','✹','✣','☁','◷'][id]||'✧')
 mark.style.left=x+'%';mark.style.top=y+'%'
 mark.style.color=slot>=0?['#8fe576','#6e6770','#fff2a1','#bdfaff'][slot]:id===5?'#a1f186':id===6||id===0||conf.aura===15?'#211631':hues[rank(k)]
 if(conf.aura===15){mark.textContent='〰';mark.classList.add('fxThread')}
 grid.append(mark);setTimeout(()=>mark.remove(),1080)
}
function study(stats,state,count,grade,milestone=false){
 const pet=state?.forge?.roster.find(q=>q.seed===state.forge.active)
 if(!pet||state.hideStudyPet)return
 const el=node('fxStudy')
 const mode=count>0&&count%15===0?15:grade?grade>2?13:14:11
 const title=acts[mode]
 const view=attach(el,pet,form(pet),state,{},{map:true,quiet:true,tier:0,special:-1,look:Object.fromEntries(keys.map(q=>[q,-1]))})
 el.title=title;el.setAttribute('aria-label',pet.name+' · '+title)
 stats.append(el)
 if(milestone)view.play('realm');else view.play('act',mode)
 return view
}
return {attach,auraId,load,equip,need,items,choices,rank,nature,study,trail}
})()
