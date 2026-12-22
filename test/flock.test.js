import {test} from 'node:test'
import assert from 'node:assert/strict'
import {subjectOf,gather,look,behave,CALL,REST} from '../public/werkstatt/flock.js'
const HOUR=3600000
const pet=(seed,fields=[],ms=fields.reduce((n,f)=>n+f[1],0))=>({seed,record:{ms,fields:fields.map(([id,ms])=>({id,ms}))}})
// A row of tiles, 100 px apart, everybody awake and nobody near the pointer.
const world=(n,extra={})=>({pets:Array.from({length:n},(_,i)=>pet(1000+i*37)),at:Array.from({length:n},(_,i)=>[i*100,0]),groups:[Array.from({length:n},(_,i)=>i)],base:Array(n).fill(0),pointer:null,stir:0,call:null,...extra})
test('A Mini belongs to the subject it spent the most time on',()=>{
 assert.equal(subjectOf(pet(1,[['a',5000],['b',9000]])),'b')
 assert.equal(subjectOf(pet(1)),null)
 assert.equal(subjectOf({seed:1}),null)
 // Old hours without a subject do not make one.
 assert.equal(subjectOf(pet(1,[['a',10]],HOUR)),'a')
 assert.equal(subjectOf(pet(1,[],HOUR)),null)
})
test('Minis with the same subject stand together, those without one come last, nobody is lost',()=>{
 const pets=[pet(1),pet(2,[['a',10]]),pet(3,[['b',500]]),pet(4,[['a',20]]),pet(5)]
 const groups=gather(pets)
 assert.deepEqual(groups.map(g=>g.id),['b','a',null])
 assert.deepEqual(groups.map(g=>g.pets.map(k=>k.seed)),[[3],[4,2],[1,5]])
 assert.deepEqual(gather([]),[])
})
test('Eyes point towards the other one',()=>{
 assert.deepEqual(look([0,0],[300,0]),[3,0])
 assert.deepEqual(look([0,0],[-300,0]),[-3,0])
 assert.deepEqual(look([0,0],[0,200]),[0,2])
 assert.deepEqual(look([5,5],[5,5]),[0,0])
})
test('Everybody looks at the one that was clicked, friends hop along, then it is over',()=>{
 const w=world(6,{groups:[[0,1,2],[3,4,5]],call:{i:1,at:10000},stir:10000})
 const now=10000+CALL-100
 for(const i of [0,2,3,4,5])assert.deepEqual(behave(i,now,w).gaze,i<1?[3,0]:[-3,0])
 assert.equal(behave(1,now,w).jump,10000)
 assert.ok(behave(0,now,w).jump>10000&&behave(2,now,w).jump>10000)
 assert.equal(behave(4,now,w).jump,undefined)
 // The news travels: far away they notice later.
 assert.ok(behave(5,10000+120,w).gaze[0]!==-3||w.at[5][0]<120)
 assert.equal(behave(1,10000+CALL+1,w).jump,undefined)
})
test('Tired Minis sleep most of the time, but wake for a friend, a click and the pointer',()=>{
 const w=world(6,{groups:[[0,1],[2,3,4,5]],base:Array(6).fill(2)})
 let asleep=0
 for(let t=0;t<600000;t+=1000){w.stir=t;asleep+=behave(3,t,w).mood===2}
 assert.ok(asleep>360&&asleep<570,String(asleep))
 let t=0;while(behave(3,t,w).mood!==2||behave(0,t,w).mood!==2)t+=500
 w.stir=t
 assert.notEqual(behave(3,t,{...w,pointer:[310,10]}).mood,2)
 const called={...w,call:{i:1,at:t-CALL+200}}
 assert.notEqual(behave(1,t,called).mood,2)
 assert.notEqual(behave(0,t,called).mood,2)
 assert.equal(behave(3,t,called).mood,2)
})
test('Left alone, the whole crowd nods off one after another and wakes when the mouse moves',()=>{
 const w=world(12)
 const sleeping=t=>w.pets.filter((_,i)=>behave(i,t,w).mood===2).length
 assert.equal(sleeping(REST-1),0)
 const half=sleeping(REST+12000)
 assert.ok(half>0&&half<12,String(half))
 assert.equal(sleeping(REST+60000),12)
 w.stir=REST+60000
 assert.equal(sleeping(REST+60000),0)
})
test('Friends talk in turns and look at each other, a lone Mini does not talk to itself',()=>{
 const w=world(4,{groups:[[0,1,2],[3]]});let chats=0
 for(let t=0;t<300000;t+=250){
  w.stir=t
  const all=w.pets.map((_,i)=>behave(i,t,w)),talking=all.flatMap((p,i)=>p.talk?[i]:[])
  assert.ok(talking.length<=1);assert.ok(!talking.includes(3))
  // The speaker and one direct neighbour look at each other.
  if(talking.length){chats++;const i=talking[0];assert.ok([0,1,2].some(j=>Math.abs(j-i)===1&&all[j].gaze[0]===Math.sign(i-j)*3&&all[i].gaze[0]===Math.sign(j-i)*3))}
 }
 assert.ok(chats>60,String(chats))
})
test('The same moment always looks the same, and nobody looks outside the allowed range',()=>{
 const w=world(8,{pointer:[250,20]})
 for(let t=0;t<40000;t+=700){w.stir=t;for(let i=0;i<8;i++){const a=behave(i,t,w);assert.deepEqual(a,behave(i,t,w));assert.ok(Math.abs(a.gaze[0])<=3&&Math.abs(a.gaze[1])<=2)}}
})
