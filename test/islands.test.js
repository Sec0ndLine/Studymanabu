import {test} from 'node:test'
import assert from 'node:assert/strict'
import {migrate,genome,drawMini,recruit,available,activate,syncGrowth,clampPoint} from '../public/werkstatt/colony.js'
import {zeichne,ranks,line,COMMON,SECRET,BRED} from '../public/werkstatt/life.js'
test('Migration retains existing mini and kit, retires old types without changing original',()=>{
 const old={score:14,forge:{active:42,roster:[genome(42),{seed:55,gestalt:'nova2'},{seed:11,gestalt:'hase'}],kits:{42:{head:'hut'}},looks:{42:{body:4}}}}
 const copy=structuredClone(old),s=migrate(old)
 assert.equal(s.forge.active,42);assert.equal(s.forge.roster.length,3);assert.equal(s.isles[0].residents.length,3)
 assert(s.forge.roster.every(k=>k.gestalt.startsWith('mini')))
 assert.equal(s.forge.kits[42].head,'hut');assert.equal(s.forge.looks[42].body,4)
 assert.deepEqual(old,copy)
})
test('Every subject contributes. Reload and retry cannot duplicate growth or rolls',()=>{
 let s=migrate()
 const reviews=[['a',1,3],['a',2,3],['a',3,4],['a',4,1],['b',5,4],['x',6,2]]
 const subject=id=>id==='a'?'Literatur':'Chemie'
 syncGrowth(s,reviews,subject);assert.equal(s.success,4);assert.equal(s.blossoms,1);assert.equal(available(s),0)
 assert.equal(recruit(s),null)
 s=JSON.parse(JSON.stringify(s));syncGrowth(s,reviews,subject)
 reviews.push(['b',7,4]);syncGrowth(s,reviews,subject)
 assert.deepEqual(s.subjects.map(d=>d.count),[3,2]);assert.equal(available(s),1)
 const p=recruit(s);assert(p);assert.equal(available(s),0);assert.equal(p.born,5)
 assert.equal(s.forge.roster[0],p)
 syncGrowth(s,reviews,subject);assert.equal(available(s),0)
})
test('Movement stays on land, moving house preserves identity and collection',()=>{
 const s=migrate(),p=s.forge.roster[0]
 s.zone=1;activate(s,p);assert(!s.isles[0].residents.includes(p.seed))
 for(let i=0;i<13;i++)activate(s,drawMini(s))
 assert.equal(s.forge.roster.length,16);assert.equal(s.isles[1].residents.length,8)
 const [x,y]=clampPoint(-40,900);assert(Math.hypot((x-480)/360,(y-340)/137)<1.00001)
})
test('Repeatable genomes, collision retry and 112 lines in all stages',()=>{
 const s=migrate(),seeds=[s.forge.active,9876,9877],k=drawMini(s,()=>seeds.shift())
 assert.equal(k.seed,9876);assert.deepEqual(genome(k.seed).dna,k.dna)
 const ids=new Set();let bred=0
 for(let n=0;n<20000&&ids.size<COMMON;n++){
  const p=genome(n*31991>>>0)
  if(p.gestalt==='mini'+BRED){bred++;assert(p.genes);continue}
  if(ids.has(p.gestalt)||p.gestalt==='mini'+SECRET)continue // the secret may turn up, once in 100,000
  ids.add(p.gestalt)
  for(const l of [1,2,3])assert(!/NaN|undefined/.test(zeichne(p,l)))
 }
 assert.equal(ids.size,COMMON);assert(bred>0)
 const share=Array.from({length:4000},(_,i)=>genome(i*104729>>>0)).filter(k=>k.genes).length/4000;assert(Math.abs(share-.8)<.03)
})
test('The secret only exists as a Singularität and coats leave the rank alone',()=>{
 const secret='mini'+SECRET,count={}
 for(let n=0;n<4000;n++){
  const seed=n*104729>>>0,k=genome(seed),top=genome(seed,6),lower=genome(seed,5)
  assert.equal(k.gestalt===secret,k.seltenheit==='singular')
  assert.equal(top.gestalt===secret,seed%4===0);assert.notEqual(lower.gestalt,secret)
  assert.equal(top.seltenheit,'singular');assert.equal(genome(seed,3).coat,genome(seed,0).coat)
  count[k.coat||'']=(count[k.coat||'']||0)+1
 }
 assert(count['']>2400&&count['']<3100);assert.equal(Object.keys(count).length,11);assert(count.Regenbogen<150)
 assert.equal(ranks.length,7)
})
test('A merged card takes after its parents and keeps its genes when stored',()=>{
 const s=migrate();while(s.forge.roster.filter(k=>k.seltenheit===ranks[0]).length<3)drawMini(s)
 const used=s.forge.roster.filter(k=>k.seltenheit===ranks[0]).slice(0,3),child=drawMini(s,()=>4711,1,used)
 assert.equal(child.gestalt,'mini'+BRED);assert.equal(child.seltenheit,ranks[1]);assert(child.genes.body)
 const again=migrate(JSON.parse(JSON.stringify(s))).forge.roster.find(k=>k.seed===child.seed)
 assert.deepEqual(again.genes,child.genes);assert.equal(zeichne(again,3).length,zeichne(child,3).length)
 assert.equal(line(child).length,7)
})
