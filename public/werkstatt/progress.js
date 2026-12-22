import {practice} from './edition.js'
// Each card keeps its own ledger. Only completed minutes count toward time XP.
export function initialize(k,score=0){
 k.record??={ms:0,points:10*Math.max(0,score-(k.born||0)),answers:0}
 return k.record
}
export function earn(k,ms=0,grade=0,now=Date.now()){
 const r=initialize(k)
 practice(k,ms,grade>0,now)
 r.ms+=Math.max(0,Math.round(ms))
 if(ms>0||grade){
  // A run of good answers belongs to one session.
  if(now-(r.seen||now)>1800000)r.combo=0
  r.seen=now
 }
 if(grade>=1&&grade<=4){
  r.answers++
  r.combo=grade>=3?(r.combo||0)+1:0
  r.points+=[0,2,5,10,10][grade]
 }
}
// How lively a card back is: 0 glimmers, .45 is calm, 1 is a run of ten good answers.
// A break of more than half an hour lets the glow fade within a day.
export function mood(r,now=Date.now()){
 if(!r?.seen)return .45
 const hours=(now-r.seen)/3600000
 const fade=Math.min(1,Math.max(0,(hours-.5)/23.5))
 return (.45+.055*Math.min(10,r.combo||0))*(1-Math.sqrt(fade))
}
export const clockText=ms=>duration({record:{ms}})
export const xp=k=>(k.record?.points||0)+Math.floor((k.record?.ms||0)/60000)
export const level=k=>1+Math.floor(xp(k)/100)
export const form=k=>1+Number(xp(k)>=50)+Number(xp(k)>=200)
export function duration(k){
 const sec=Math.floor((k.record?.ms||0)/1000)
 return Math.floor(sec/3600)+' h '+String(Math.floor(sec/60)%60).padStart(2,'0')+' min '+String(sec%60).padStart(2,'0')+' s'
}
export function focusClock(){
 let last=null,until=0
 return {
  touch(now){until=now+60000},
  sample(now,running){
   const elapsed=last===null||now-last>10000?0:Math.max(0,Math.min(now,until)-last)
   last=running?now:null
   return elapsed
  }
 }
}
