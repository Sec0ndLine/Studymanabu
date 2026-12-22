import {test} from 'node:test'
import assert from 'node:assert/strict'
import {earn} from '../public/werkstatt/progress.js'
import {imprint,hearts,heraldry} from '../public/werkstatt/edition.js'
test('Print keys are distinct and immutable across reload, upgrades and renames',()=>{
 const keys=new Set(),styles=new Set(),badges=new Set()
 for(let seed=0;seed<8192;seed++){
  const pet={seed},print=imprint(pet)
  keys.add(print.key);styles.add(print.style);badges.add(heraldry(pet))
  pet.name='Blitz';earn(pet,49000,4)
  assert.deepEqual(imprint(JSON.parse(JSON.stringify(pet))),print)
 }
 assert.equal(keys.size,8192);assert.equal(styles.size,8);assert.equal(badges.size,24)
})
test('Heart counter counts sessions after a minute or an answer',()=>{
 const pet={print:{style:6}},t=new Date(2026,1,1,12).getTime()
 earn(pet,59000,0,t)
 assert.equal(pet.record.sessions,undefined)
 earn(pet,1000,0,t+1000)
 earn(pet,0,3,t+2000)
 assert.equal(pet.record.sessions,1)
 earn(pet,0,1,t+902000)
 assert.equal(pet.record.sessions,2)
})
test('Missed full calendar days count once across reload and DST',()=>{
 const pet={print:{style:6}},day=n=>new Date(2026,2,27+n,12).getTime()
 assert.equal(hearts(pet,day(45)),3)
 earn(pet,0,3,day(0))
 assert.equal(hearts(pet,day(3)),3)
 assert.equal(hearts(pet,day(4)),2)
 assert.equal(hearts(pet,day(7)),1)
 earn(pet,0,3,day(4))
 const saved=JSON.parse(JSON.stringify(pet))
 assert.equal(hearts(saved,day(7)),2)
 assert.equal(hearts(saved,day(8)),1)
 assert.equal(hearts(saved,day(21)),0)
 assert.equal(saved.record.sessions,2)
})
