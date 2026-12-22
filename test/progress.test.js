import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initialize,earn,xp,level,form,duration,focusClock} from '../public/werkstatt/progress.js'
import {migrate,activate,drawMini} from '../public/werkstatt/colony.js'
test('Earlier stages remain and new cards start from zero',()=>{
 const k={born:5}
 initialize(k,25)
 assert.equal(form(k),3)
 assert.equal(duration(k),'0 h 00 min 00 s')
 initialize(k,85)
 assert.equal(xp(k),200)
 const s=migrate();s.score=75;s.individualLevels=true
 const card=drawMini(s)
 assert.equal(level(card),1)
 assert.equal(form(card),1)
})
test('Switching active mini isolates learning and progression after reload',()=>{
 const s=migrate();s.individualLevels=true
 const [a,b]=s.forge.roster
 activate(s,a)
 const add=(ms,g)=>earn(s.forge.roster.find(k=>k.seed===s.forge.active),ms,g)
 add(3600500,3)
 assert.equal(form(a),2)
 activate(s,b)
 for(let i=0;i<10;i++)add(1500,4)
 const [first,second]=JSON.parse(JSON.stringify(s)).forge.roster
 assert.equal(duration(first),'1 h 00 min 00 s')
 assert.equal(xp(first),70)
 assert.equal(level(second),2)
 assert.equal(duration(second),'0 h 00 min 15 s')
 assert.equal(second.record.answers,10)
})
test('Clock excludes background, paused and idle time',()=>{
 const clock=focusClock()
 clock.touch(0)
 clock.sample(0,true)
 let sum=0
 for(let t=1000;t<=90000;t+=1000)sum+=clock.sample(t,true)
 assert.equal(sum,60000)
 clock.touch(90000)
 assert.equal(clock.sample(90700,false),700)
 assert.equal(clock.sample(93000,true),0)
 assert.equal(clock.sample(150000,true),0)
})
