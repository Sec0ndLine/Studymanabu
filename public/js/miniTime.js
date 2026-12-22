import {trackField} from '../werkstatt/signature.js'
import * as KB from './kb.js'
import {markMastery} from '../werkstatt/living.js'
import * as S from './store.js'
import {focusClock,initialize,earn} from '../werkstatt/progress.js'

const key=k=>'miniXP:'+k.seed
export function restoreProgress(k,score){
 if(S.settings[key(k)])k.record=structuredClone(S.settings[key(k)])
 initialize(k,score)
}
export function activeMini(){
 const album=S.settings['inseln:v1'],f=album?.forge
 return f?.roster.find(k=>k.seed===f.active)
}
const clock=focusClock()
let current,dirty=false,enabled=false,field=null,reviewField=null
function fieldFor(node){
 if(!node)return null
 const deck=KB.deckOf(node)
 if(deck&&(deck===S.settings.jpDeckwords||deck===S.settings.jpDeckkana))return '~jp'
 const doc=S.docOf(node)
 return deck||KB.folderOf(doc)||doc?.id||null
}
export function reviewSubject(node){
 if(enabled)sample()
 reviewField=fieldFor(node)
 field=reviewField
}
function flush(){
 if(current&&dirty){
  S.setSetting(key(current),structuredClone(current.record))
  dirty=false
 }
}
function sample(stop=false){
 const running=!stop&&enabled&&!document.hidden&&document.hasFocus()&&!document.querySelector('.modal-back,dialog[open]')
 const ms=clock.sample(performance.now(),running)
 if(current&&ms){earn(current,ms);trackField(current,field,ms);dirty=true}
}
export function enterStudy(kind,id){
 sample(true);flush()
 field=kind==='review'?reviewField:['kana','words'].includes(kind)?'~jp':fieldFor(id)
 current=activeMini()
 if(current)restoreProgress(current,S.settings['inseln:v1'].score)
 enabled=!!current&&['doc','board','words','kana','review'].includes(kind)&&!(kind==='review'&&document.querySelector('.review-done,.pz-raum'))
 clock.touch(performance.now())
 sample()
}
export function answerMini(grade,id,review){
 if(!current||!enabled)return
 sample()
 earn(current,0,grade);markMastery(current,id,review);dirty=true;flush()
}
export function stopStudy(){sample(true);flush();enabled=false}
export function installClock(){
 for(const event of ['pointerdown','keydown','wheel','input','touchstart']){
  window.addEventListener(event,()=>{
   if(!enabled)return
   sample();clock.touch(performance.now())
  },{capture:true,passive:true})
 }
 const pause=()=>{sample(true);flush()}
 for(const event of ['blur','pagehide','beforeunload'])window.addEventListener(event,pause,{capture:true})
 const resume=()=>{
  // The active card can change in another Studymanabu window.
  if(enabled){
   flush()
   current=activeMini()
   if(current)restoreProgress(current,S.settings['inseln:v1'].score)
  }
  clock.touch(performance.now());sample()
 }
 window.addEventListener('focus',resume)
 document.addEventListener('visibilitychange',()=>document.hidden?pause():resume())
 setInterval(()=>{if(enabled)sample()},1000)
 setInterval(flush,15000)
}
