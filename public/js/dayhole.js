// Was das Schwarze Loch heute zu fressen bekommt: offene Karten kreisen, geschaffte sind gefallen.
import * as S from './store.js'
import * as KB from './kb.js'
import {cardFaces} from './cards.js'
import {plain} from './markup.js'
import {dayIndex} from './stats.js'

const WIDE=/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/
/** Kurzform einer Kartenfrage, die um das Loch kreisen kann. Zeigt nie die Antwort. */
export function shortWord(text){
 const line=String(text||'').replace(/\[[^\]]*\]|_{2,}/g,' ').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).find(Boolean)||''
 const max=WIDE.test(line)?6:12
 if([...line].length<=max)return line
 let out=''
 for(const word of line.split(' ')){
  if([...out,' ',...word].length>max)break
  out=(out+' '+word).trim()
 }
 return(out||[...line].slice(0,max-1).join(''))+'…'
}
/** Beginn des Lerntags; vor `dayStart` Uhr zählt noch der Vortag. */
export function dayBegin(now,dayStart=4){
 const d=new Date(now-dayStart*3600e3)
 d.setHours(0,0,0,0)
 return d.getTime()+dayStart*3600e3
}
/**
 * Teilt Karten in offen und geschafft. last: Map Karte → letzte Bewertung heute.
 * waiting: richtig beantwortet, kommt heute aber gleich noch einmal (Lernschritt).
 */
export function split({due,fresh,soon},last){
 const open=[...due,...fresh],ids=new Set(open.map(c=>c.id))
 const waiting=soon.filter(c=>!ids.has(c.id))
 const eaten=[...last].filter(([id,grade])=>grade>=3&&!ids.has(id)).map(([id])=>id)
 const total=eaten.length+open.length
 return{open,waiting,eaten,power:total?eaten.length/total:0,done:!open.length&&!waiting.length&&eaten.length>0}
}
/**
 * Läuft das Lernen? Sieben Lerntage in Folge, heute eingeschlossen, mit je mindestens fünf richtigen
 * Antworten, und heute fünf davon ohne Fehler hintereinander. Das steht bewusst nirgends in der App.
 */
export function inFlow(reviews,now=Date.now(),dayStart=4){
 const today=dayIndex(now,dayStart),good=new Map()
 let run=0,best=0
 for(const[,ts,grade]of reviews){
  const day=dayIndex(ts,dayStart)
  if(day>today||day<today-6)continue
  if(grade>=3)good.set(day,(good.get(day)||0)+1)
  if(day===today){run=grade>=3?run+1:0;best=Math.max(best,run)}
 }
 return best>=5&&Array.from({length:7},(_,i)=>good.get(today-i)||0).every(n=>n>=5)
}
export function wordOf(card){
 const node=card&&S.nodes.get(card.node)
 if(!node)return''
 const kids=S.childrenOf(node.id).map(id=>S.nodes.get(id)?.text||'')
 return shortWord(plain(cardFaces(node,card,kids)?.front||''))
}
export function holeDay(now=Date.now()){
 const {due,fresh}=KB.studyQueue(now)
 const left=Math.max(0,Number(S.settings.newPerDay??20)-KB.newIntroducedToday(now))
 const soon=[...S.cards.values()].filter(c=>!c.suspended&&!KB.isPausedDoc(c.node)&&(c.state==='learning'||c.state==='relearning')&&c.due<=now+20*60000)
 const begin=dayBegin(now,Number(S.settings.dayStart??4)),last=new Map()
 for(const[id,ts,grade]of S.reviews)if(ts>=begin&&S.cards.has(id)){last.delete(id);last.set(id,grade)}
 return split({due,fresh:fresh.slice(0,left),soon},last)
}
/** Wörter zum Kreisen: je Notiz nur eines, damit Vorder- und Rückseite sich nicht verraten. */
export function wordsOf(cards,limit=24){
 const notes=new Set(),out=[]
 for(const c of [...cards].sort((a,b)=>(a.kind==='f'?0:1)-(b.kind==='f'?0:1))){
  if(out.length>=limit)break
  if(notes.has(c.node))continue
  notes.add(c.node)
  const word=wordOf(c)
  if(word&&!out.includes(word))out.push(word)
 }
 return out
}
