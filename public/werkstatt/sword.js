// Sword spirits can be pulled out of the ground. For half a minute one takes the place of the mouse
// pointer: its tip is the exact point that is clicked, and every click is a cut.
import {h} from '../js/ui.js'
import {draw,palette,tube,G} from './pixel.js'
import {figure} from './life.js'
import {form} from './progress.js'
export const LAST=30000
export const isSword=k=>k.genes?.body==='blade'
let now=null
/** Seed of the sword that is in the hand right now, otherwise null. */
export const held=()=>now?.seed??null
export const drop=()=>now?.drop()
/** Last painted row of a picture: the tip of the sword. */
export function tipOf(B){
 for(let y=G-1;y>=0;y--){const row=[];for(let x=0;x<G;x++)if(B[y*G+x])row.push(x);if(row.length)return[(row[0]+row.at(-1)+1)/2,y+1]}
 return[G/2,G]
}
export function take(k,from){
 drop()
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches,sp=figure(k),flat={...sp,look:{...sp.look,tilt:0}},ink=palette(k,sp),SCALE=4,SIZE=2
 const picture=u=>draw({...k,temperament:'ruhig'},Math.max(2,form(k)),flat,{u,mood:0,only:'blade'})
 const canvas=h('canvas',{width:G*SCALE,height:G*SCALE}),ctx=canvas.getContext('2d'),[tx,ty]=tipOf(picture(0))
 canvas.style.width=canvas.style.height=G*SIZE+'px'
 // The tip sits in the corner and the grip points down and to the right, like a normal arrow.
 const pose=(turn=0)=>`rotate(${135+turn}deg) translate(${-tx*SIZE}px,${-ty*SIZE}px)`
 const el=h('div',{class:'swordHand','aria-hidden':'true'},canvas,h('i'))
 el.style.setProperty('--glow',k.akzent);canvas.style.transform=pose()
 const r=from.getBoundingClientRect()
 let x=r.left+r.width/2,y=r.top+r.height*.8,raf=0,seen=false
 const move=e=>{x=e.clientX;y=e.clientY;seen=true;el.classList.toggle('writing',!!e.target.closest?.('input,textarea,[contenteditable]'))}
 const cut=e=>{
  move(e);if(still)return
  canvas.animate([{transform:pose()},{transform:pose(38),offset:.25},{transform:pose(-46),offset:.55},{transform:pose()}],{duration:260,easing:'ease-out'})
  const arc=h('div',{class:'swordCut',html:`<svg width="120" height="120" viewBox="-60 -60 120 120" shape-rendering="crispEdges"><path d="M-40 26A48 48 0 0 1 34 -34A62 62 0 0 0 -40 26Z" fill="${k.akzent}"/><path d="M-34 14A42 42 0 0 1 26 -32A52 52 0 0 0 -34 14Z" fill="#fff6e4"/></svg>`})
  arc.style.left=x-60+'px';arc.style.top=y-60+'px';document.body.append(arc)
  arc.animate([{opacity:0,transform:'scale(.5) rotate(-50deg)'},{opacity:1,offset:.35,transform:'scale(1) rotate(0)'},{opacity:0,transform:'scale(1.12) rotate(26deg)'}],{duration:280,easing:'ease-out'}).onfinish=()=>arc.remove()
 }
 const key=e=>{
  const typing=e.target.closest?.('input,textarea,select,[contenteditable]')
  if(e.key!=='Escape'&&(e.key.toLowerCase()!=='e'||typing||e.ctrlKey||e.metaKey||e.altKey)||e.repeat)return
  if(e.key!=='Escape'){e.preventDefault();e.stopImmediatePropagation()}
  me.drop()
 }
 const begin=performance.now(),out=()=>el.style.visibility='hidden',back=()=>el.style.visibility=''
 const me={seed:k.seed,drop(){
  if(now!==me)return
  now=null;cancelAnimationFrame(raf);document.documentElement.classList.remove('armed');el.remove()
  removeEventListener('pointermove',move,true);removeEventListener('pointerdown',cut,true);removeEventListener('keydown',key,true)
  document.documentElement.removeEventListener('pointerleave',out);document.documentElement.removeEventListener('pointerenter',back)
 }}
 now=me
 document.body.append(el);document.documentElement.classList.add('armed')
 addEventListener('pointermove',move,true);addEventListener('pointerdown',cut,true);setTimeout(()=>now===me&&addEventListener('keydown',key,true))
 document.documentElement.addEventListener('pointerleave',out);document.documentElement.addEventListener('pointerenter',back)
 let last=-1
 const tick=t=>{
  const age=t-begin
  if(age>LAST)return me.drop()
  // A modal dialog covers everything outside it, so the sword moves into it.
  const top=[...document.querySelectorAll('dialog[open]')].at(-1)||document.body
  if(el.parentNode!==top)top.append(el)
  el.classList.toggle('late',age>LAST*.7);el.style.setProperty('--left',100-age/LAST*100+'%')
  const f=still?0:Math.floor(t/240)%16
  if(f!==last){last=f;tube(ctx,picture(f/16),G,ink,SCALE)}
  // Until the mouse moves, the sword rises out of the ground.
  const lift=seen||still?0:Math.min(1,age/500)*40
  el.style.transform=`translate(${x}px,${y-lift}px)`
  raf=requestAnimationFrame(tick)
 }
 raf=requestAnimationFrame(tick)
 return me
}
