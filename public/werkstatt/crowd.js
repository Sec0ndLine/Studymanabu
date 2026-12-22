// The whole collection at once: one Mini large on the left, all of them small on the right.
// The small ones stand with those who learned the same subject and live together (flock.js).
import {t as _t,T as _T} from '../js/i18n.js'
import {h} from '../js/ui.js'
import {draw,drawOrb,palette,tube,orbColours,G,ORB,FRAMES,TURNS} from './pixel.js'
import {figure,label} from './life.js'
import {feed} from './food.js'
import {form,mood} from './progress.js'
import {isSword,take,held} from './sword.js'
import {gather,behave,look,subjectOf,REST} from './flock.js'
import {scene,pair,choose,teach,prepare,LETTER} from './talk.js'
import {counter} from './counter.js'
import {fieldColor} from './signature.js'
import {zones,hand,answer as respond} from './touch.js'
const LOOP=3840,HOP=850
/** Pictures per loop for the large Mini. With the 16 of the small ones it visibly jumps at this size. */
export const smooth=128
const CALM=5600,TURN=55
/** The eyes move one pixel at a time towards where they want to look. */
export const easeGaze=(from,to)=>from.map((v,i)=>v+Math.sign(to[i]-v))
/** 0 calm, 1 happy, 2 sleepy, 3 proud. It follows the last learning round. */
export function feeling(r,now=Date.now()){
 if(!r?.seen)return 0
 if(now-r.seen>20*3600e3)return 2
 const m=mood(r,now)
 return m>.9?3:m>.6?1:0
}
/** One picture on its canvas. Only redraws when something can have changed. `fine`: more pictures, slower loop. */
export function painter(k,box,still,fine=false){
 const sp=feed(figure(k),k.food),stage=form(k),N=sp.secret?ORB:G,frames=fine?smooth:sp.secret?TURNS:FRAMES,loop=fine?CALM:LOOP,scale=Math.max(1,Math.round(box/N))
 const canvas=h('canvas',{width:N*scale,height:N*scale,'aria-hidden':'true'}),ctx=canvas.getContext('2d'),plain=sp.secret?orbColours:palette(k,sp)
 let last=''
 return{canvas,paint(now,{gaze=[0,0],jump=-1e9,mood=0,only='',talk=false,prop='',arms='',gape=0,bliss=false}={}){
  const f=still?0:Math.floor((now/loop+(k.seed%97)/97)%1*frames),hop=still||now-jump>HOP?null:(now-jump)/HOP
  const key=[f,gaze,mood,hop,only,talk,prop,arms,gape,bliss].join()
  if(key===last)return
  last=key
  const pose={u:f/frames,shut:!still&&Math.floor(f/frames*16)===11,gaze,mood,hop,only,talk,prop,arms,gape,bliss}
  tube(ctx,sp.secret?drawOrb(k,stage,pose):draw(k,stage,sp,pose),N,k.coat==='Regenbogen'?palette(k,sp,f*360/frames):plain,scale)
 }}
}
/**
 * info(k): text below the stage, onpick(k), title(id): name of a subject, ep(k): {from,to,quiet} for the ring,
 * questions(id): what Minis of a subject can ask, check(question,typed): 'ja', 'fast', 'teils' or 'nein',
 * book: what Minis learned from you, onteach(book), chatty: whether they talk, onchatty(v). Returns {el,stop}.
 */
export function crowd(all,chosen,{info,onpick=()=>{},title=id=>id,ep,questions=()=>[],check=()=>'nein',book={},onteach=()=>{},chatty=true,onchatty=()=>{}}){
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches,groups=gather(all),pets=groups.flatMap(g=>g.pets)
 const stage=h('button',{type:'button',class:'crowdHero'}),text=h('div',{class:'crowdInfo'}),grid=h('div',{class:'crowdGrid'+(pets.length>30?' many':pets.length>12?' some':'')})
 const ringPlace=h('div',{class:'crowdRing'}),side=h('div',{class:'crowdSide'},grid)
 const el=h('div',{class:'crowd'},h('div',{class:'crowdStage'},ringPlace,text),side)
 const seen=new Set(),tiles=new Map()
 const world={pets,at:pets.map(()=>[0,0]),groups:[],base:pets.map(k=>feeling(k.record)),pointer:null,stir:performance.now(),call:null,talk:null,cheer:null}
 let zone=()=>'',feel=hand(),lean=0,power=0,felt='',calmed=0
 let hero,pet,gaze=[0,0],eyes=[0,0],turned=0,jump=-1e9,raf=0
 const watch=new IntersectionObserver(list=>{for(const e of list)e.isIntersecting?seen.add(e.target.firstChild):seen.delete(e.target.firstChild)},{rootMargin:'80px'})
 function show(k,hop){
  pet=k;hero=painter(k,240*Math.min(2,Math.ceil(devicePixelRatio||1)),still,true);gaze=eyes=[0,0];zone=zones(k,form(k),feed(figure(k),k.food));feel=hand();power=0;felt=''
  // The ring around the Mini: its level, filled by what is still missing for the next one.
  const {from,to,quiet}=ep(k),ring=counter(from,{art:stage,still})
  ring.el.querySelector('.epSum').append(h('small',{},_T`· noch ${100-to%100} bis Level ${2+Math.floor(to/100)}`))
  ringPlace.replaceChildren(ring.el);ring.to(to,quiet?120:500,quiet)
  stage.replaceChildren(hero.canvas,...(isSword(k)?[h('span',{class:'crowdKey'},_t('[E] Aufheben'))]:[]));stage.setAttribute('aria-label',_T`${k.name} hüpfen lassen`)
  text.replaceChildren(...info(k))
  for(const [seed,{tile}]of tiles)tile.setAttribute('aria-pressed',String(seed===k.seed))
  if(hop)jump=performance.now()
  if(hop){world.call={i:pets.indexOf(k),at:jump};world.stir=jump}
  if(still)rest()
  hero.paint(performance.now(),{mood:feeling(k.record)})
 }
 const measure=()=>{const o=grid.getBoundingClientRect();pets.forEach((k,i)=>{const r=tiles.get(k.seed).art.canvas.getBoundingClientRect();world.at[i]=[r.left-o.left+r.width/2,r.top-o.top+r.height/2]})}
 // Without motion the others simply keep looking at the chosen one.
 const rest=()=>{const n=pets.indexOf(pet);pets.forEach((k,i)=>tiles.get(k.seed).art.paint(0,{gaze:look(world.at[i],world.at[n]),mood:i===n?1:world.base[i]}))}
 const sized=new ResizeObserver(()=>{measure();if(still&&pet)rest();if(talk)place(scene(talk,performance.now())?.who??talk.a)})
 const named=groups.some(g=>g.id!==null)
 for(const g of groups){
  const row=h('div',{class:'crowdTiles'}),name=g.id===null?_t('Noch ohne Fach'):title(g.id)
  grid.append(h('section',{class:'crowdGroup',style:{'--subject':g.id===null?'#8f8a99':fieldColor(g.id)}},named?h('h3',{},name):null,row))
  world.groups.push(g.pets.map(k=>pets.indexOf(k)))
  for(const k of g.pets){
   const art=painter(k,96,still),tile=h('button',{type:'button',onclick:()=>{onpick(k);show(k,true)}},art.canvas,h('span',{},k.name),h('small',{},label(k,form(k))))
   tiles.set(k.seed,{tile,art});art.canvas.art=art;art.index=pets.indexOf(k);art.paint(0);row.append(tile);watch.observe(tile)
  }
 }
 sized.observe(grid)
 // Every click makes the Mini hop. On the head it also strokes, on the belly it tickles.
 const where=e=>{const r=hero.canvas.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
 const quietly=()=>{ // without motion only the face changes
  if(!still)return
  const kind=feel.at(performance.now());hero.paint(0,{bliss:kind==='stroke',mood:kind==='tickle'?1:feeling(pet.record)})
  clearTimeout(calmed);if(kind)calmed=setTimeout(quietly,200)
 }
 stage.onclick=e=>{const now=performance.now();if(e.detail&&feel.tap(zone(...where(e)),now))quietly();jump=now}
 let hadAt=null
 stage.addEventListener('pointermove',e=>{
  const [x,y]=where(e);lean=Math.max(-1,Math.min(1,(x-.5)*3))
  if(hadAt){feel.move(zone(x,y),Math.hypot(x-hadAt[0],y-hadAt[1]),performance.now());quietly()}
  hadAt=[x,y]
 })
 stage.addEventListener('pointerleave',()=>{hadAt=null})
 // E picks up the sword on the stage. It then takes the place of the mouse pointer for a while.
 const key=e=>{
  if(!el.isConnected)return removeEventListener('keydown',key)
  if(e.key.toLowerCase()!=='e'||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open],.modal-back')||held()||!isSword(pet))return
  e.preventDefault();e.stopImmediatePropagation();take(pet,hero.canvas)
 }
 addEventListener('keydown',key)
 el.onpointermove=e=>{
  const o=grid.getBoundingClientRect()
  world.stir=performance.now();world.pointer=e.clientX>=o.left?[e.clientX-o.left,e.clientY-o.top]:null
  const r=stage.getBoundingClientRect(),at=(v,size)=>Math.max(-3,Math.min(3,Math.round(v/size*5)))
  gaze=[at(e.clientX-r.left-r.width/2,r.width),Math.round(at(e.clientY-r.top-r.height/2,r.height)*.7)]
 }
 el.onpointerleave=()=>{gaze=[0,0];world.pointer=null}
 // ---- talks: one pair at a time, the rules are in talk.js ----
 const pool=new Map(groups.filter(g=>g.id!==null).map(g=>[g.id,questions(g.id)])),asks=i=>pool.get(subjectOf(pets[i]))||[]
 const said=[],bubble=h('div',{class:'crowdSay',hidden:true}),canTalk=!still&&pets.length>1&&[...pool.values()].some(l=>l.length)
 let talk=null,next=performance.now()+2500,step=''
 el.append(bubble)
 if(canTalk){
  const b=h('button',{type:'button',class:'crowdTalk','aria-pressed':String(chatty),onclick:()=>{chatty=!chatty;b.setAttribute('aria-pressed',String(chatty));onchatty(chatty);if(chatty)next=performance.now()+600;else quiet()}},_t('Gespräche'))
  side.append(b)
 }
 function quiet(){talk=world.talk=null;step='';bubble.hidden=true}
 function place(i){
  const o=el.getBoundingClientRect(),g=grid.getBoundingClientRect(),r=tiles.get(pets[i].seed).tile.getBoundingClientRect(),mid=r.left+r.width/2-o.left
  bubble.style.maxWidth=Math.min(290,g.width)+'px'
  const w=bubble.offsetWidth,hi=bubble.offsetHeight,left=Math.max(g.left-o.left,Math.min(g.right-o.left-w,mid-w/2)),top=r.top-o.top-hi+4,under=top<6
  bubble.classList.toggle('under',under)
  bubble.style.left=left+'px';bubble.style.top=(under?r.bottom-o.top-2:top)+'px'
  bubble.style.setProperty('--tail',Math.max(14,Math.min(w-14,mid-left))+'px')
 }
 // Your turn: type the answer, or let the one who asked tell it.
 function answer(t){
  const note=h('small',{role:'status'}),input=h('input',{type:'text','aria-label':_t('Deine Antwort auf: ')+t.q,placeholder:_t('Deine Antwort …'),autocomplete:'off',autocapitalize:'off',spellcheck:'false'})
  const busy=()=>{t.busy=world.stir=performance.now()}
  const submit=()=>{
   if(t!==talk||t.solved!=null||t.shown!=null||!input.value.trim())return
   const now=performance.now(),v=check(t.x,input.value),seed=pets[t.b].seed
   busy()
   if(v==='ja'||v==='fast'){
    t.solved=now;world.cheer={i:t.b,at:now}
    book=teach(book,seed,t.x.id,pets.map(k=>k.seed));onteach(book)
    return
   }
   t.missed=now;note.textContent=v==='teils'?_t('Fast! Da fehlt noch etwas.'):_t('Hm, das glaube ich nicht.')
   bubble.classList.remove('shake');void bubble.offsetWidth;bubble.classList.add('shake')
   input.select();place(t.b)
  }
  input.oninput=input.onfocus=busy
  input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit()}}
  return[h('div',{class:'crowdQuestion'},t.q),input,note,h('div',{class:'crowdFoot'},h('button',{type:'button',onclick:submit},_t('Antworten')),h('button',{type:'button',class:'plain',onclick:()=>{if(t===talk)t.shown=performance.now()}},_t('Auflösen')))]
 }
 function converse(now){
  if(!talk){
   if(!canTalk||!chatty||now<next||now-world.stir>=REST)return
   const shown=new Set([...seen].map(c=>c.art.index)),two=pair(world,i=>asks(i).length>0,i=>shown.has(i)),x=two&&choose(asks(two[0]),said)
   if(!x){next=now+3000;return}
   talk={a:two[0],b:two[1],x,q:x.q,answer:x.a,...prepare(x,book,pets[two[1]].seed),start:now,shown:null}
  }
  const s=scene(talk,now)
  if(!s){quiet();next=now+6000+Math.random()*7000;return}
  const n=Math.floor(s.since/LETTER),typing=n<s.text.length
  if(s.step!==step){
   step=s.step
   const name=pets[s.who].name
   // The whole text takes its room at once, the letters then appear in place.
   bubble.replaceChildren(h('b',{},name),h('p',{},h('span',{}),h('i',{})),...(step==='du'?answer(talk):[]))
   bubble.lastLetters=-1;bubble.hidden=false;bubble.classList.toggle('asks',step==='du')
  }
  const at=Math.min(n,s.text.length)
  if(at!==bubble.lastLetters){
   const first=bubble.lastLetters<0,[a,b]=bubble.querySelector('p').children
   bubble.lastLetters=at;a.textContent=s.text.slice(0,at);b.textContent=s.text.slice(at)
   if(first)place(s.who)
  }
  world.talk={a:talk.a,b:talk.b,step,typing,missed:talk.missed}
 }
 const tick=now=>{
  if(!el.isConnected)return stop()
  const away=held()===pet.seed
  stage.classList.toggle('taken',away)
  if(now-turned>TURN){turned=now;eyes=easeGaze(eyes,gaze)}
  const kind=away?'':feel.at(now)
  if(kind)felt=kind
  power+=((kind?1:0)-power)*.16
  if(power<.01&&!kind&&felt){felt='';power=0;hero.canvas.style.transform=''}
  if(felt){const a=respond(felt,now,lean,power);hero.canvas.style.transformOrigin='50% 82%';hero.canvas.style.transform=`translateX(${a.x.toFixed(2)}%) rotate(${a.angle.toFixed(2)}deg) scale(${a.sx.toFixed(3)},${a.sy.toFixed(3)})`}
  hero.paint(now,{gaze:kind==='stroke'?[0,0]:eyes,jump,mood:kind==='tickle'?1:kind?0:feeling(pet.record),bliss:kind==='stroke',gape:kind==='tickle'&&Math.floor(now/120)%2?.25:0,only:away?'ground':''})
  converse(now)
  for(const c of seen)c.art.paint(now,behave(c.art.index,now,world))
  raf=requestAnimationFrame(tick)
 }
 const stop=()=>{cancelAnimationFrame(raf);clearTimeout(calmed);watch.disconnect();sized.disconnect();removeEventListener('keydown',key)}
 if(pets.length){show(pets.find(k=>k.seed===chosen)||pets[0]);if(!still)raf=requestAnimationFrame(tick)}
 else el.replaceChildren(_t('Keine passenden Minis.'))
 return{el,stop}
}
