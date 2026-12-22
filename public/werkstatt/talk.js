// A talk between two Minis: one asks a card question, the other answers or does not know and looks at you.
// Pure rules, no window needed. Nothing here rates a card.
import {t as _t,T as _T} from '../js/i18n.js'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const LETTER=32,WAIT=18000,WRITE=40000
/** Reading time for a text that types itself. */
export const reading=text=>clamp(1500+text.length*(LETTER+38),2600,9000)
/**
 * Where the talk stands: {step,who,text,since} or null when it is over.
 * t: a (asks), b (is asked), q, answer, known, start, shown (moment of "Auflösen" or null),
 * taught (b learned this from you), solved (moment of your right answer), busy (you last typed something).
 */
export function scene(t,now){
 let from=t.start
 const at=(step,who,text,ms)=>{if(now<from+ms)return{step,who,text,since:now-from};from+=ms;return null}
 const open=at('frage',t.a,t.q,reading(t.q))||at('denkt',t.b,'…',1900)
 if(open)return open
 if(t.known){const text=(t.taught?_t('Das hast du mir beigebracht: '):'')+t.answer;return at('antwort',t.b,text,reading(text))}
 if(t.solved!=null){from=t.solved;const text=_T`Ja! ${t.answer}. Das merke ich mir.`;return at('gelernt',t.b,text,reading(text)+900)}
 if(t.shown!=null){from=t.shown;return at('gezeigt',t.a,t.answer,reading(t.answer)+1500)}
 // Whoever is typing gets all the time they need.
 return at('du',t.b,t.taught?_t('Das weiß ich noch von dir! Und du?'):_t('Hm, weiß ich nicht. Weißt du es?'),Math.max(WAIT,(t.busy??-1e9)+WRITE-from))||at('spaeter',t.b,_t('Dann ein andermal.'),2600)
}
/** Who talks next: [asker, asked] or null. The asker needs questions, the asked one is a friend or else the nearest Mini. */
export function pair(w,ready,visible,random=Math.random){
 const all=w.pets.map((_,i)=>i).filter(visible),can=all.filter(ready)
 if(!can.length||all.length<2)return null
 const a=can[Math.floor(random()*can.length)],friends=w.groups.find(g=>g.includes(a)).filter(i=>i!==a&&visible(i))
 if(friends.length)return[a,friends[Math.floor(random()*friends.length)]]
 const far=i=>Math.hypot(w.at[i][0]-w.at[a][0],w.at[i][1]-w.at[a][1])
 // Not always the same neighbour: one of the three nearest.
 const near=all.filter(i=>i!==a).sort((x,y)=>far(x)-far(y)).slice(0,3)
 return[a,near[Math.floor(random()*near.length)]]
}
/** A question that was not asked lately. `said` is kept by the caller. */
export function choose(list,said,random=Math.random){
 let open=list.filter(x=>!said.includes(x.q))
 if(!open.length){said.length=0;open=list}
 const x=open[Math.floor(random()*open.length)]
 if(x){said.push(x.q);if(said.length>40)said.shift()}
 return x||null
}
/** What a Mini learned from you: {seed:[card ids]}. Keeps the newest 300 and forgets Minis that are gone. */
export function teach(book,seed,id,alive){
 const out={}
 for(const k of alive)if(book?.[k]?.length)out[k]=book[k]
 out[seed]=[...(out[seed]||[]).filter(x=>x!==id),id].slice(-300)
 return out
}
/** Does Mini `seed` answer this question itself? What is due stays a question, even if it was taught. */
export function prepare(x,book,seed){
 const taught=!!book?.[seed]?.includes(x.id)
 return{known:x.known||taught&&!x.due,taught}
}
