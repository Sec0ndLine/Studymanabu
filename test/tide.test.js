import {test} from 'node:test'
import assert from 'node:assert/strict'
import {signature,edge,wet,glide} from '../public/werkstatt/tide.js'
import {animus} from '../public/werkstatt/animus.js'
import {migrate} from '../public/werkstatt/colony.js'
test('Forms inherit fields and respect explicit overrides',()=>{
 assert.equal(signature({body:1,aura:-1}),4)
 assert.equal(signature({body:4,aura:-1}),17)
 assert.equal(signature({body:1,aura:0}),0)
})
test('Both new effects persist without progression costs',()=>{
 const s=migrate(),[a,b]=s.forge.roster
 for(const [pet,id] of [[a,4],[b,17]]){
  assert.ok(animus.equip(s,pet,{...animus.load(s,pet),aura:id}))
  assert.equal(animus.load(JSON.parse(JSON.stringify(s)),pet).aura,id)
 }
 assert.equal(s.score,0)
})
test('Water drag and garden bounds',()=>{
 assert.ok(wet(500,710));assert.ok(!wet(440,553))
 const a={x:490,y:545},b={x:490,y:710}
 for(const f of [a,b])glide(f,651,f.y,160,.04)
 assert.ok(a.x>b.x)
 for(const pt of [[0,0],[1200,100],[500,1000],[600,700]]){
  const [x,y]=edge(...pt)
  assert.ok(y>=479&&y<=812)
  for(let i=0;i<240;i++)glide(a,x,y,178,.04)
  assert.ok(Math.hypot(a.x-x,a.y-y)<2)
 }
})
