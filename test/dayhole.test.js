import test from 'node:test'
import assert from 'node:assert/strict'
import {slotsFor,orbitAt,fallAt} from '../public/js/blackhole.js'

delete globalThis.BroadcastChannel // store.js hielte sonst den Test offen
const {shortWord,split,dayBegin,inFlow}=await import('../public/js/dayhole.js')

test('lange Fragen werden kurz, Lücken verraten nichts',()=>{
 assert.equal(shortWord('本'),'本')
 assert.equal(shortWord('Was ist Rhetorik eigentlich genau?'),'Was ist…')
 assert.equal(shortWord('Donaudampfschifffahrt'),'Donaudampfs…')
 assert.doesNotMatch(shortWord('Die [Hauptstadt] von X'),/Haupt/)
 assert.equal(shortWord('  \n\n'),'')
})
test('falsch beantwortete Karten bleiben offen, erst ganz zum Schluss geht die Sonne auf',()=>{
 const a={id:'a'},b={id:'b'},c={id:'c'}
 const mid=split({due:[a],fresh:[],soon:[]},new Map([['a',1],['b',3]]))
 assert.deepEqual(mid.eaten,['b']);assert.equal(mid.power,.5);assert.equal(mid.done,false)
 assert.equal(split({due:[],fresh:[],soon:[c]},new Map([['c',3]])).done,false)
 assert.equal(split({due:[],fresh:[],soon:[]},new Map([['a',3]])).done,true)
 assert.equal(split({due:[],fresh:[],soon:[]},new Map()).done,false)
})
test('vor vier Uhr zählt noch der Vortag',()=>{
 const at=h=>new Date(2026,11,18,h).getTime()
 assert.equal(dayBegin(at(2)),new Date(2026,11,17,4).getTime())
 assert.equal(dayBegin(at(9)),new Date(2026,11,18,4).getTime())
})
test('jedes offene Wort kommt an die Reihe, gefallene enden im Loch',()=>{
 const words=Array.from({length:17},(_,i)=>'w'+i),n=slotsFor(words),seen=new Set()
 for(let t=0;t<24*30;t+=3){
  const now=Array.from({length:n},(_,i)=>orbitAt(i,n,t,17).index)
  assert.equal(new Set(now).size,n) // kein Wort doppelt
  now.forEach(i=>seen.add(i))
 }
 assert.equal(seen.size,17)
 const end=fallAt(.99);assert.ok(Math.hypot(end.x,end.y)<12&&end.alpha<.1)
})
test('das Loch braucht sieben Tage in Folge und einen guten Lauf heute',()=>{
 const now=new Date(2026,11,18,20).getTime(),day=(back,grades=[3,3,4,3,3])=>grades.map((g,i)=>['k'+i,now-back*86400e3-3600e3+i*1000,g])
 const week=[6,5,4,3,2,1].flatMap(d=>day(d))
 assert.equal(inFlow([...week,...day(0)],now),true)
 assert.equal(inFlow(week,now),false) // heute noch nichts
 assert.equal(inFlow([...week.slice(5),...day(0)],now),false) // erst sechs Tage
 assert.equal(inFlow([...week.filter(r=>r[1]<now-4*86400e3||r[1]>now-3*86400e3),...day(0)],now),false) // Lücke
 assert.equal(inFlow([...week,...day(0,[3,3,1,3,3,3])],now),false) // kein Lauf
 assert.equal(inFlow([...week,...day(0,[1,3,3,3,3,3,1])],now),true) // ein Fehler danach verdirbt ihn nicht
})
