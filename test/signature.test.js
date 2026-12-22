import {test} from 'node:test'
import assert from 'node:assert/strict'
import {HOUR,sky,fieldsOf,trackField,signed} from '../public/werkstatt/signature.js'
import {imprint} from '../public/werkstatt/edition.js'
test('Signature unlocks at 1000 h for one Mini, never changes the imprint',()=>{
 const k={seed:234,record:{ms:1000*HOUR-1}}
 const print={...imprint(k)}
 assert.equal(signed(k),false)
 assert.deepEqual(sky(k),[])
 k.record.ms++
 assert.equal(signed(k),true)
 assert.equal(sky(k).length,1)
 assert.deepEqual(k.print,print)
 assert.equal(sky(k)[0].id,'~legacy')
})
test('Updated hours change one pattern without moving unrelated stars',()=>{
 const k={seed:11,record:{ms:1000*HOUR}}
 trackField(k,'Math',100*HOUR)
 trackField(k,'Art',900*HOUR)
 const start=sky(k)
 const next=JSON.parse(JSON.stringify(k))
 assert.deepEqual(sky(next),start)
 trackField(next,'Math',700*HOUR)
 next.record.ms+=700*HOUR
 const end=sky(next)
 assert.deepEqual(start[1],end[1])
 assert.notDeepEqual(start[0].points,end[0].points)
 assert.ok(start[0].energy<end[0].energy)
 assert.notEqual(start[0].color,start[1].color)
})
test('Unattributed hours stay separate and missing fields do not create time',()=>{
 const k={seed:8,record:{ms:1200*HOUR}}
 trackField(k,'Art',500*HOUR);trackField(k,null,1234)
 assert.deepEqual(fieldsOf(k),[{id:'Art',ms:500*HOUR},{id:'~legacy',ms:700*HOUR}])
})
