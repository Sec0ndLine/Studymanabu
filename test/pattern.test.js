import {test} from 'node:test'
import assert from 'node:assert/strict'
import {variant,press,similar,patternName,surface,surfaceName} from '../public/werkstatt/pattern.js'
import {imprint} from '../public/werkstatt/edition.js'
import {migrate,drawMini} from '../public/werkstatt/colony.js'
import {divide} from '../public/werkstatt/preview.js'
test('New cards get their pattern before they enter the album and keep it',()=>{
 const s=migrate();s.individualLevels=true
 const k=drawMini(s)
 assert.equal(k.print.v,2)
 const copy=JSON.parse(JSON.stringify(k))
 assert.deepEqual(variant(copy.print),variant(k.print))
 assert.deepEqual(imprint(copy),k.print)
})
test('Cards from edition 1 keep their artwork',()=>{
 const print=imprint({seed:77})
 assert.equal(print.v,1);assert.equal(variant(print),null);assert.equal(patternName(print),'')
})
test('No two patterns in one collection look alike or share a number',()=>{
 const roster=[]
 for(let seed=1;seed<=1500;seed++){const k={seed};press(k,roster);roster.push(k)}
 assert.equal(new Set(roster.map(k=>variant(k.print).number)).size,1500)
 for(let i=0;i<1500;i++)for(let j=0;j<i;j++)assert.ok(!similar(roster[i].print,roster[j].print))
})
test('Simulated hours always add up',()=>{
 for(const n of [0,1,999,1000,2999])for(const w of [[4,3,2,1],[0,0,0],[1,0,0]])assert.equal(divide(n,w).reduce((a,b)=>a+b),n)
})
test('Overprints and finishes are spread evenly within every motif',()=>{
 const kinds={},finish={}
 for(let i=0;i<40000;i++){
  const k={seed:(i*2654435761)>>>0},print=imprint(k);print.v=2;print.salt=0
  const v=variant(print)
  kinds[print.style+'/'+v.kind]=(kinds[print.style+'/'+v.kind]||0)+1
  finish[v.finish]=(finish[v.finish]||0)+1
 }
 assert.equal(Object.keys(kinds).length,80)
 for(const n of Object.values(kinds))assert.ok(n>380&&n<620,String(n))
 for(const n of Object.values(finish))assert.ok(n>3000&&n<3700,String(n))
})
test('Rarity decides surface and colour change',()=>{
 for(let style=0;style<8;style++)for(let rank=0;rank<7;rank++)assert.equal(surface(rank,style).colours,rank>=2)
 assert.deepEqual([0,1,2,3,6].map(r=>surfaceName(r,4)),['Matt','Matt','Spiegelnd','Holo','Holo'])
 assert.deepEqual([0,1,2].map(r=>surfaceName(r,7)),['Spiegelnd','Spiegelnd','Holo'])
})
