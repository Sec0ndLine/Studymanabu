// Stroking and tickling the large Mini: found on every body, never by accident, over again soon.
import test from 'node:test'
import assert from 'node:assert/strict'
import {answer,hand,zones} from '../public/werkstatt/touch.js'
import {genome} from '../public/werkstatt/colony.js'
import {bodies} from '../public/werkstatt/genes.js'
import {BRED,figure} from '../public/werkstatt/life.js'
import {draw,G} from '../public/werkstatt/pixel.js'

const area=at=>{const n={head:0,belly:0};for(let y=0;y<48;y++)for(let x=0;x<48;x++){const z=at((x+.5)/48,(y+.5)/48);if(z)n[z]++}return n}
test('Every Mini has a head to stroke and a belly to tickle, the head above',()=>{
 const seen=new Set()
 const check=(k,name)=>{const sp=figure(k);for(const stage of [1,3]){const at=zones(k,stage,sp),n=area(at);assert.ok(n.head>=25&&n.belly>=25,name+' '+stage+' '+JSON.stringify(n));assert.equal(at(.01,.01),'');assert.equal(at(-1,2),'')}}
 for(let i=0;i<4000&&seen.size<bodies.length;i++){const k=genome(i*7919>>>0);if(!k.genes||seen.has(k.genes.body))continue;seen.add(k.genes.body);check(k,k.genes.body)}
 for(let i=0;i<BRED;i++)check({seed:7,gestalt:'mini'+i,farbe:'#cc8866',akzent:'#ffe0a0'},'mini'+i)
})
test('Passing by does nothing, a stroke or two does, and it ends by itself',()=>{
 const h=hand();h.move('head',.05,0);h.move('head',.05,16);assert.equal(h.at(20),'')
 for(let i=0;i<6;i++)h.move('head',.05,32+i*16)
 assert.equal(h.at(130),'stroke');assert.equal(h.at(3000),'')
 const g=hand();for(let i=0;i<20;i++)g.move('belly',.05,i*16);assert.equal(g.at(330),'tickle')
 const j=hand();for(let i=0;i<20;i++)j.move(i%2?'head':'belly',.05,i*16);assert.equal(j.at(330),'','crossing from one to the other is no stroke')
 const slow=hand();for(let i=0;i<20;i++)slow.move('head',.05,i*600);assert.equal(slow.at(11410),'')
})
test('A click counts at once, beside the Mini it does not',()=>{
 const h=hand();assert.equal(h.tap('',0),false);assert.equal(h.at(1),'');assert.equal(h.tap('belly',0),true);assert.equal(h.at(500),'tickle');assert.equal(h.at(1200),'')
})
test('Without a hand the Mini stands still, and it never moves far',()=>{
 assert.deepEqual(answer('',500,1,1),{angle:0,x:0,sx:1,sy:1})
 for(const kind of ['stroke','tickle'])for(let t=0;t<3000;t+=17){const a=answer(kind,t,1,1);assert.ok(Math.abs(a.angle)<6&&Math.abs(a.x)<2&&Math.abs(a.sx-1)<.06&&Math.abs(a.sy-1)<.06)}
 assert.ok(answer('stroke',0,1,1).angle>0);assert.ok(answer('stroke',0,-1,1).angle<0)
})
test('Closed eyes are another picture than a blink, and other pictures stay as they were',()=>{
 const k=genome(142542),sp=figure(k),a=draw(k,1,sp,{bliss:true}),b=draw(k,1,sp,{shut:true}),c=draw(k,1,sp,{}),d=draw(k,1,sp,{bliss:false})
 assert.equal(a.length,G*G);assert.notDeepEqual(a,b);assert.notDeepEqual(a,c);assert.deepEqual(c,d)
})
