import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {turn,faces,leafCurve,LEAVES} from '../public/js/book3d.js'
import {swarmPaths,glyphAt} from '../public/js/blackhole.js'

const closed=Array(LEAVES).fill(0)
const flat=closed.map((_,i)=>i<LEAVES/2?-86:86)

test('Seiten behalten beim Biegen ihre Länge',()=>{
 for(const angle of [0,40,-88])for(const curl of [0,25]){
  const c=leafCurve(0,angle,4,curl,76)
  const length=c.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-c[i][0],p[1]-c[i][1]),0)
  assert.ok(Math.abs(length-76)<1e-6)
 }
})
test('im Regal liegt der Buchrücken vorn, aufgeschlagen ganz hinten',()=>{
 const shelf=faces({left:0,right:0,leaves:closed,view:turn({tip:-90})})
 const open=faces({left:90,right:90,leaves:flat,view:turn({look:17})})
 assert.ok(shelf.slice(-4).some(f=>f.fill==='#812d42'))
 assert.equal(open[0].fill,'#812d42')
 for(const f of [...shelf,...open])assert.doesNotMatch(f.d,/NaN|undefined/)
})
test('die Sonne wird am Horizont abgeschnitten',()=>{
 const code=fs.readFileSync(new URL('../public/js/homeArt.js',import.meta.url),'utf8')
 assert.match(code,/<g clip-path="url\(#haSky\)"><circle class="haSun"/)
})
test('der Sternschwarm beginnt und endet im Punkt',()=>{
 const reach=k=>Math.max(0,...(swarmPaths(k).join('').match(/-?\d+\.\d/g)||[]).map(n=>Math.abs(n)))
 assert.equal(reach(0),0);assert.equal(reach(1),0)
 assert.ok(reach(.5)>90);assert.ok(reach(.985)<25)
})
test('Schriftzeichen fallen nach innen und sind am Ende unsichtbar',()=>{
 const a=glyphAt(0,.2*6.4),b=glyphAt(0,.99*6.4),r=g=>Math.hypot(g.x,g.y)
 assert.ok(r(b)<r(a));assert.ok(b.alpha<.05);assert.ok(b.pull>a.pull)
})
test('das Buch liegt vor dem Schwarzen Loch und seinen Zeichen',()=>{
 const code=fs.readFileSync(new URL('../public/js/homeArt.js',import.meta.url),'utf8'),at=c=>code.indexOf(`<g class="${c}"`)
 assert.ok(at('haHole')>0&&at('haHole')<at('haLetters')&&at('haLetters')<at('haDesk')&&at('haDesk')<at('haBook'))
})
