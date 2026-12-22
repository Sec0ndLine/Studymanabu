import {t as _t,T as _T} from '../js/i18n.js'
import {ranks} from './life.js'
import {drawMini} from './colony.js'
// Cards needed to reach the next rank. Singularities are the end of the line.
export const costs=[3,4,5,6,7,8]
export const rankOf=k=>Math.max(0,ranks.indexOf(k.seltenheit))
/** Own learning time plus everything inherited from fused cards. */
export const totalTime=k=>(k.record?.ms||0)+(k.fusion?.ms||0)
export const totalAnswers=k=>(k.record?.answers||0)+(k.fusion?.answers||0)
export function problem(state,seeds){
 const pets=seeds.map(id=>state.forge.roster.find(k=>k.seed===id))
 if(new Set(seeds).size!==seeds.length||pets.some(k=>!k))return _t('Diese Karten sind nicht mehr in deiner Sammlung.')
 if(!pets.length)return _t('Wähle zuerst Karten aus.')
 const rank=rankOf(pets[0])
 if(pets.some(k=>rankOf(k)!==rank))return _t('Alle Karten brauchen denselben Rang.')
 if(!costs[rank])return _t('Höher als Singularität geht es nicht.')
 if(pets.length!==costs[rank])return _T`Für diesen Rang brauchst du ${costs[rank]} Karten.`
 return ''
}
/** Suggests the least used cards. The active Mini and special cards are left for a manual choice. */
export function suggest(state,rank){
 const free=state.forge.roster.filter(k=>rankOf(k)===rank&&k.seed!==state.forge.active&&!k.living)
 return free.sort((a,b)=>totalTime(a)-totalTime(b)).slice(0,costs[rank]).map(k=>k.seed)
}
/** Merges the cards into one of the next rank. The used cards move to the archive. */
export function fuse(state,seeds,random){
 const reason=problem(state,seeds)
 if(reason)throw Error(reason)
 const s=state.forge,used=seeds.map(id=>s.roster.find(k=>k.seed===id))
 const pet=drawMini(state,random,rankOf(used[0])+1,used)
 pet.record={ms:0,points:0,answers:0}
 pet.fusion={
  ms:used.reduce((sum,k)=>sum+totalTime(k),0),
  answers:used.reduce((sum,k)=>sum+totalAnswers(k),0),
  from:used.map(k=>({seed:k.seed,name:k.name})),
 }
 const gone=new Set(seeds)
 s.roster=s.roster.filter(k=>!gone.has(k.seed))
 for(const island of state.isles||[])island.residents=island.residents.filter(id=>!gone.has(id))
 ;(s.archive??=[]).push(...structuredClone(used))
 if(gone.has(s.active))s.active=pet.seed
 return pet
}
