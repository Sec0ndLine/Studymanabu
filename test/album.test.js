import {test} from 'node:test'
import assert from 'node:assert/strict'
import {genome,migrate,recruit} from '../public/werkstatt/colony.js'
import {animus} from '../public/werkstatt/animus.js'
test('Seeded cards keep the same aura across growth and reload',()=>{
 const s=migrate()
 s.success=120
 for(let j=0;j<20;j++){
  const pet=recruit(s,()=>j)
  assert.equal(pet.auraRoll,genome(j).auraRoll)
  s.score+=5
  const saved=JSON.parse(JSON.stringify(s)),copy=saved.forge.roster[0]
  assert.equal(animus.auraId(copy,animus.load(saved,copy)),pet.auraRoll)
 }
})
test('All 18 auras can occur, around one in eight cards has one',()=>{
 const seen=new Set()
 let hits=0
 for(let i=0;i<8192;i++){
  const {auraRoll}=genome(i)
  if(auraRoll!==-1){hits++;seen.add(animus.choices.aura[auraRoll])}
 }
 assert.equal(seen.size,18);assert.ok(!seen.has(undefined))
 assert.ok(hits>950&&hits<1100)
})
test('Existing looks and inherited auras survive the switch to cards',()=>{
 const pet=genome(181)
 delete pet.auraRoll
 pet.seltenheit='episch'
 assert.equal(animus.auraId(pet,{aura:-1}),181%17)
 assert.equal(animus.auraId(pet,{aura:17}),17)
})
