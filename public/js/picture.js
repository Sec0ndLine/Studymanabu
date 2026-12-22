import { t as _t, T as _T } from './i18n.js';
import {places,landscape} from './places.js'
import * as S from './store.js'
import {h} from './ui.js'
import words,{scenes} from './words.js'
export function indexOfWord(node){
 const match=/^words(\d+)$/.exec(node?.jpSource)
 return match && words[+match[1]]?.[0]===node.text ? +match[1] : -1
}
export function streaks(){
 const history=words.map((_,i)=>[...(S.settings['recall'+i]||[])])
 for(const [id,ts,r] of S.reviews){
  const i=indexOfWord(S.nodes.get(S.cards.get(id)?.node))
  if(i>=0)history[i].push([ts,r>=3])
 }
 return history.map(list=>{
  list.sort((a,b)=>a[0]-b[0])
  return !list.at(-1)?.[1]?0:list.at(-2)?.[1]?2:1
 })
}
export function mark(i,ok){
 const key='recall'+i
 S.setSetting(key,[...(S.settings[key]||[]).slice(-1),[Date.now(),ok]])
}
export const hint=i=>S.settings['memo'+i]?.trim()||scenes[i][2]
export const context=i=>words.some((w,j)=>i!==j&&w[0]===words[i][0])?words[i][3]:''
export function picture(i){
 const [a,b,t]=scenes[i]
 const fig=h('div',{class:'printArt',role:'img','aria-label':t,style:{backgroundImage:landscape(i)}},
  h('i',{}),h('span',{},a+'\uFE0F'),h('span',{},b+'\uFE0F'),h('b',{lang:'ja'},words[i][0]),h('em',{},String(i+1).padStart(3,'0')))
 fig.title=_t(places[i%5])+_t(' · Gasse ')+(1+Math.floor(i/5))
 return fig
}
