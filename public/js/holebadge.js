// Kleines Schwarzes Loch beim Üben: verschluckt jede richtig beantwortete Frage.
import {h} from './ui.js'
import {scene} from './homeArt.js'
import {holeDefs,holeMarkup} from './blackhole.js'
import {holeDay} from './dayhole.js'

export function holeBadge(){
 if(scene()!=='loch')return null
 const el=h('div',{class:'holeBadge','aria-hidden':'true',html:`<svg viewBox="-95 -50 190 100"><defs>${holeDefs}</defs><circle class="hbSun" r="30" cy="4"/>${holeMarkup}</svg>`})
 const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches
 const update=()=>{
  const day=holeDay()
  el.style.setProperty('--power',day.power.toFixed(3))
  el.classList.toggle('done',day.done)
 }
 update()
 let flying=null
 const stop=()=>{const f=flying;flying=null;if(f){f.anim.cancel();f.fly.remove();update()}}
 return{el,update,
  /** Bricht einen Flug ab. Das Loch zeigt dann gleich den neuen Stand. */
  stop,
  /** from: Lage der Frage vor dem Neuzeichnen, text: ihr Wortlaut */
  swallow(from,text){
   stop()
   const to=el.getBoundingClientRect()
   if(still()||!text||!from?.width||!to.width)return update()
   const fly=h('span',{class:'holeFly','aria-hidden':'true'},text)
   document.body.append(fly)
   const w=fly.offsetWidth/2,hgt=fly.offsetHeight/2
   const a=[from.left+Math.min(from.width,w*2)/2,from.top+from.height/2],b=[to.left+to.width/2,to.top+to.height/2]
   const tilt=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
   const at=(x,y,turn,sx,sy)=>`translate(${x-w}px,${y-hgt}px) rotate(${turn}deg) scale(${sx},${sy})`
   const bow=[a[0]+(b[0]-a[0])*.55,a[1]+(b[1]-a[1])*.35]
   // Erst zögernd, dann immer schneller und lang gezogen
   const anim=fly.animate([
    {transform:at(a[0],a[1],0,1,1),opacity:1,easing:'ease-in'},
    {transform:at(bow[0],bow[1],tilt*.4,.95,.7),opacity:1,offset:.6,easing:'ease-in'},
    {transform:at(b[0],b[1],tilt,.22,.04),opacity:.5}
   ],{duration:620})
   flying={fly,anim}
   anim.onfinish=()=>{
    flying=null;fly.remove();update()
    el.animate([{transform:'scale(1)'},{transform:'scale(1.09)'},{transform:'scale(1)'}],{duration:320,easing:'ease-out'})
   }
  }}
}
