import {test} from 'node:test'
import assert from 'node:assert/strict'
import {migrate,drawMini} from '../public/werkstatt/colony.js'
import {costs,fuse,problem,suggest,totalTime,rankOf} from '../public/werkstatt/fusion.js'
import {earn,mood,level,duration} from '../public/werkstatt/progress.js'
import {variant} from '../public/werkstatt/pattern.js'
import {ranks} from '../public/werkstatt/life.js'
function album(rank,count){
 const s=migrate();s.individualLevels=true;s.forge.roster=[]
 for(let i=0;i<count;i++){const k=drawMini(s);k.seltenheit=ranks[rank];k.record={ms:(i+1)*60000,points:5,answers:i+1}}
 s.forge.active=s.forge.roster[0].seed
 return s
}
test('Every rank needs one card more than the last and yields the next rank',()=>{
 assert.deepEqual(costs,[3,4,5,6,7,8])
 costs.forEach((n,r)=>{
  const s=album(r,n+1),seeds=s.forge.roster.slice(1).map(k=>k.seed)
  const pet=fuse(s,seeds)
  assert.equal(rankOf(pet),r+1);assert.equal(s.forge.roster.length,2);assert.equal(s.forge.archive.length,n)
 })
 const s=album(6,8);assert.match(problem(s,s.forge.roster.map(k=>k.seed)),/Singularität/)
})
test('Own time restarts, total time adds up, also through a second fusion',()=>{
 const s=album(0,3),pet=fuse(s,s.forge.roster.map(k=>k.seed))
 assert.equal(pet.record.ms,0);assert.equal(duration(pet),'0 h 00 min 00 s');assert.equal(level(pet),1)
 assert.equal(totalTime(pet),360000);assert.equal(pet.fusion.answers,6)
 assert.equal(s.forge.active,pet.seed);assert.equal(pet.print.v,2);assert.ok(variant(pet.print))
 earn(pet,60000,3)
 assert.equal(pet.record.ms,60000);assert.equal(totalTime(pet),420000)
 for(let i=0;i<3;i++){const k=drawMini(s);k.seltenheit=ranks[1];k.record={ms:1000,points:0,answers:0}}
 const next=fuse(s,s.forge.roster.map(k=>k.seed))
 assert.equal(totalTime(JSON.parse(JSON.stringify(next))),423000)
})
test('A refused fusion changes nothing',()=>{
 const s=album(0,4),ids=s.forge.roster.map(k=>k.seed),before=JSON.stringify(s)
 for(const bad of [[],ids.slice(0,2),ids,[ids[0],ids[0],ids[1]],[ids[0],ids[1],-5]])assert.throws(()=>fuse(s,bad))
 s.forge.roster[0].seltenheit='selten';assert.throws(()=>fuse(s,ids.slice(0,3)))
 s.forge.roster[0].seltenheit='gewoehnlich';assert.equal(JSON.stringify(s),before)
})
test('Suggestions spare the active Mini and living editions',()=>{
 const s=album(0,6);s.forge.roster[1].living=true
 const ids=suggest(s,0)
 assert.equal(ids.length,3);assert.ok(!ids.includes(s.forge.active)&&!ids.includes(s.forge.roster[1].seed))
})
test('Mood rises with correct answers and glimmers after a break',()=>{
 const k={record:{ms:0,points:0,answers:0}},t=1e12,hour=3600000
 assert.equal(mood(k.record,t),.45)
 for(let i=0;i<10;i++)earn(k,0,3,t+i)
 assert.ok(Math.abs(mood(k.record,t+10)-1)<1e-9)
 assert.ok(mood(k.record,t+5*hour)<.7);assert.equal(mood(k.record,t+25*hour),0)
 earn(k,0,1,t+20);assert.ok(Math.abs(mood(k.record,t+20)-.45)<1e-9)
 earn(k,0,4,t+30);earn(k,1000,0,t+2*hour);assert.equal(k.record.combo,0)
})
