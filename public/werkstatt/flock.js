// How the small Minis in the crowd live together. Pure rules: the same moment gives the same picture.
// Nothing here is saved, and nothing changes a Mini or its experience.
import {random} from './pixel.js'
/** How long everybody looks at a clicked Mini, and how long the mouse must rest before they nod off. */
export const CALL=2600,REST=45000,CHEER=2400
const NEAR=130,CHAT=5600,IDLE=3400,NAP=16000
const chance=(...n)=>random(n.reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261))()
/** The subject with the most learning time. Time from before subjects were counted does not decide. */
export function subjectOf(k){
 let best=null
 for(const f of k.record?.fields||[])if(f.ms>0&&f.id!=='~legacy'&&(!best||f.ms>best.ms))best=f
 return best?best.id:null
}
/** Minis by subject, the most practised subject first, Minis without a subject last. */
export function gather(pets){
 const groups=new Map()
 for(const k of pets){
  const id=subjectOf(k),ms=id===null?0:k.record.fields.find(f=>f.id===id).ms
  if(!groups.has(id))groups.set(id,{id,ms:0,list:[]})
  const g=groups.get(id);g.ms+=ms;g.list.push([k,ms])
 }
 return [...groups.values()].sort((a,b)=>(a.id===null)-(b.id===null)||b.ms-a.ms)
  .map(g=>({id:g.id,pets:g.list.sort((a,b)=>b[1]-a[1]).map(([k])=>k)}))
}
/** Eye position in pixels for looking from one place to another. */
export function look(a,b){
 const x=b[0]-a[0],y=b[1]-a[1],d=Math.hypot(x,y)
 return d<1?[0,0]:[Math.round(x/d*3)||0,Math.round(y/d*2)||0]
}
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const t0=w=>w.talk?.a
/** Two neighbours of a group that talk right now: [speaker, listener]. */
function chat(g,now,w){
 const list=w.groups[g]
 if(list.length<2)return null
 const slot=Math.floor(now/CHAT+g*.37),part=(now/CHAT+g*.37)%1
 if(chance(w.pets[list[0]].seed,slot,7)>.55||part>.86)return null
 const n=Math.floor(chance(w.pets[list[0]].seed,slot,11)*(list.length-1)),pair=[list[n],list[n+1]]
 return Math.floor(part*4)%2?pair.reverse():pair
}
/**
 * What Mini `i` does at this moment: {gaze,mood,jump?,talk?,prop?} for painter().
 * w: pets, at (centre of each tile), groups (indexes), base (0 calm, 1 happy, 2 tired, 3 proud),
 * pointer ([x,y] or null), stir (last mouse movement), call ({i,at} of the last click or null),
 * talk ({a,b,step} of talk.js or null), cheer ({i,at}: you taught Mini i something, or null).
 */
export function behave(i,now,w){
 const seed=w.pets[i].seed,me=w.at[i],tired=w.base[i]===2,awake=tired?0:w.base[i]
 const g=w.groups.findIndex(list=>list.includes(i)),since=w.call?now-w.call.at:Infinity
 const friend=w.call&&w.groups[g].includes(w.call.i)
 const near=w.pointer&&gap(me,w.pointer)<NEAR
 if(since<CALL){
  if(w.call.i===i)return{gaze:[0,0],mood:1,jump:w.call.at}
  // The news travels outwards. Sleepers only wake for a friend.
  const heard=80+gap(me,w.at[w.call.i])*.9
  if(since>Math.min(heard,900)&&(friend||!tired||near))
   return{gaze:look(me,w.at[w.call.i]),mood:friend?1:awake,...(friend?{jump:w.call.at+Math.min(heard,900)+120}:{})}
 }
 // Everybody in the group of the one who learned something jumps, one after another, twice.
 const c=w.cheer,joy=c?now-c.at-Math.min(700,gap(me,w.at[c.i])*1.1):-1
 if(joy>=0&&joy<CHEER&&(c.i===i||i===t0(w)||w.groups[g].includes(c.i)))
  return{gaze:c.i===i?[0,0]:look(me,w.at[c.i]),mood:1,jump:now-joy%1150}
 const t=w.talk
 if(t&&(i===t.a||i===t.b)){
  const step=t.step,to=look(me,w.at[i===t.a?t.b:t.a])
  if(step==='du'&&!(i===t.b&&now-(t.missed??-1e9)<1500))return i===t.b?{gaze:[0,0],mood:0}:{gaze:to,mood:awake}
  if(i===t.b&&(step==='denkt'||step==='du'))return{gaze:[0,-2],mood:4}
  const speaks=i===(step==='frage'||step==='gezeigt'?t.a:t.b)
  return{gaze:to,mood:['antwort','gezeigt','gelernt'].includes(step)?1:awake,talk:speaks&&!!t.typing}
 }
 if(!near){
  if(now-w.stir>=REST+chance(seed,3)*24000)return{gaze:[0,0],mood:2}
  if(tired&&chance(seed,Math.floor(now/NAP+chance(seed,5)),13)<.8)return{gaze:[0,0],mood:2}
 }
 const two=now-w.stir<REST?chat(g,now,w):null
 if(two?.includes(i)){
  const other=two[0]===i?two[1]:two[0]
  if(w.base[two[0]]!==2&&w.base[two[1]]!==2)return{gaze:look(me,w.at[other]),mood:awake,talk:two[0]===i}
 }
 if(near)return{gaze:look(me,w.pointer),mood:awake}
 // On their own: look around, sometimes read (only who has learned something) or drink tea.
 const slow=Math.floor(now/(IDLE*3)+chance(seed,17)),busy=chance(seed,slow,19)
 if(busy<.1)return{gaze:[0,1],mood:awake,prop:subjectOf(w.pets[i])!==null&&busy<.07?'read':'tea'}
 const slot=Math.floor(now/IDLE+chance(seed,23)),dice=chance(seed,slot,29)
 if(dice<.45)return{gaze:[0,0],mood:awake}
 const list=w.groups[g],mate=list[Math.floor(chance(seed,slot,31)*list.length)]
 return{gaze:dice<.8&&mate!==i?look(me,w.at[mate]):[dice<.9?-2:2,0],mood:awake}
}
