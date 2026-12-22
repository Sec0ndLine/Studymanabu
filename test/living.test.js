import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chapter,livingRoll,markMastery} from '../public/werkstatt/living.js'
import {imprint} from '../public/werkstatt/edition.js'
import {genome} from '../public/werkstatt/colony.js'
test('Living edition is rare and stable across reloads',()=>{
 let hits=0
 for(let seed=0;seed<100000;seed++)if(livingRoll(seed)){
  hits++
  const pet=genome(seed)
  assert.ok(pet.living)
  const copy=JSON.parse(JSON.stringify(pet))
  assert.deepEqual(imprint(copy),imprint(pet))
 }
 assert.ok(hits>55&&hits<145)
})
test('Completed milestones only, including after 500 hours',()=>{
 assert.deepEqual([0,9.999,10,49.99,50,99.99,100,499.99,500,700].map(chapter),[0,0,1,1,2,2,3,3,4,4])
})
test('One star per mature flashcard on a living mini only',()=>{
 const pet={living:true,record:{}}
 const review={state:'review',s:21}
 assert.equal(markMastery(pet,'a',{...review,s:20.9}),false)
 assert.equal(markMastery(pet,'a',{...review,state:'relearning'}),false)
 assert.equal(markMastery(pet,'a',review),true)
 const saved=JSON.parse(JSON.stringify(pet))
 assert.equal(markMastery(saved,'a',review),false)
 assert.equal(markMastery(saved,'b',review),true)
 assert.deepEqual(saved.record.stars,['a','b'])
 assert.equal(markMastery({record:{}},'a',review),false)
})
