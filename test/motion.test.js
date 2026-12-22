import {test} from 'node:test'
import assert from 'node:assert/strict'
import {split,wheels} from '../public/werkstatt/counter.js'
import {outline,hole,order,reach} from '../public/js/maskReveal.js'
import {draw,drawOrb,orbColours,palette,ghostLines,FRAMES,TURNS,ORB} from '../public/werkstatt/pixel.js'
import {miniLines,miniPet,zeichne,figure,coats,COMMON,SECRET,BRED} from '../public/werkstatt/life.js'

// The store would keep a channel to other windows open and the test would never end.
delete globalThis.BroadcastChannel
const {grid,fit,travel,aside,place,WORLD}=await import('../public/js/shelf.js')

test('A gain stops at every level and loses no point',()=>{
 for(const [a,b] of [[60,65],[60,100],[99,101],[100,160],[0,1000],[260,520]]){
  const legs=split(a,b,1000)
  assert.equal(legs[0].a,a);assert.equal(legs.at(-1).b,b)
  legs.forEach((leg,i)=>{
   assert.equal(Math.floor((leg.b-1)/100),Math.floor(leg.a/100));assert.equal(leg.full,leg.b%100===0)
   if(i){assert.equal(leg.a,legs[i-1].b);assert.ok(leg.start>=legs[i-1].end)}
  })
 }
 assert.deepEqual(split(40,40),[])
 const bursts=split(0,1000).filter(l=>l.full).map(l=>l.end)
 bursts.forEach((t,i)=>assert.ok(!i||t-bursts[i-1]>334))
})
test('The wheels show the number and carry over at nine',()=>{
 const read=v=>wheels(v,4).map(w=>w.digit??' ').join('')
 assert.equal(read(0),'   0');assert.equal(read(60),'  60');assert.equal(read(1204),'1204');assert.equal(read(100),' 100')
 assert.ok(wheels(99.5,4)[2].roll>.4);assert.equal(wheels(98.5,4)[2].roll,0)
})
test('Tiles stay inside their folder without touching, for any number of files',()=>{
 const inside=(a,b)=>a.x>=b.x-1e-6&&a.y>=b.y-1e-6&&a.x+a.w<=b.x+b.w+1e-6&&a.y+a.h<=b.y+b.h+1e-6
 for(const n of [1,2,3,6,7,17,40,300]){
  const kids=()=>Array.from({length:n},(_,i)=>({id:i}))
  const root=place({kids:[{kids:kids()},{kids:[{kids:kids()},...kids()]},{kids:[]}]})
  const check=node=>{
   for(const k of node.kids||[]){assert.ok(k.rect.w>0&&inside(k.rect,node.rect));check(k)}
   const all=(node.kids||[]).map(k=>k.rect)
   for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)assert.ok(all[i].x>=all[j].x+all[j].w||all[j].x>=all[i].x+all[i].w||all[i].y>=all[j].y+all[j].h||all[j].y>=all[i].y+all[i].h)
  }
  check(root)
 }
 assert.deepEqual(grid(0,WORLD,1),[])
})
test('The camera starts and ends exactly and zooms steadily',()=>{
 const a=fit(WORLD,1200,600,10),b=fit({x:100,y:80,w:60,h:64},1200,600,30)
 assert.deepEqual(travel(a,b,1),b)
 const s=travel(a,b,0);for(const k of ['x','y','z'])assert.ok(Math.abs(s[k]-a[k])<1e-6)
 let last=0;for(let i=0;i<=20;i++){const q=travel(a,b,i/20);assert.ok(q.z>last&&Number.isFinite(q.x+q.y));last=q.z}
 const same=travel(a,{...a,x:900},.5);assert.ok(Math.abs(same.x-(a.x+900)/2)<1e-6)
 assert.deepEqual(aside({x:0,y:0,w:2,h:2},{x:0,y:0,w:2,h:2},1),[0,0])
})
test('Every mask shape ends as a circle that clears the whole cover',()=>{
 for(const shape of order)for(const [w,h,x,y] of [[200,60,0,0],[40,300,20,150],[90,90,90,10]]){
  const d=outline(shape,x,y,reach(w,h,x,y)*1.15,1)
  assert.ok(!/NaN|Infinity/.test(hole(w,h,d)+outline(shape,x,y,30)))
  const far=d.match(/-?[\d.]+ -?[\d.]+/g).map(p=>p.split(' ').map(Number)).map(([a,b])=>Math.hypot(a-x,b-y))
  assert.ok(Math.min(...far)>=reach(w,h,x,y))
 }
})
test('Species keep their stored numbers and every one draws cleanly in every stage and mood',()=>{
 assert.equal(COMMON,104+ghostLines.length);assert.equal(SECRET,COMMON);assert.equal(BRED,miniLines.length-1)
 assert.equal(miniLines[0][0],'Flocke');assert.equal(miniLines[12][0],'Schillerei');assert.equal(miniLines[103][0],'Blubb')
 const looks=new Set()
 for(let i=0;i<COMMON;i++)for(const stage of [1,2,3]){
  const k=miniPet(i,i*7919+1,i%3),sp=figure(k),P=palette(k,sp)
  for(const pose of [{u:0},{u:.7,shut:true},{u:.3,mood:1},{u:.4,mood:2},{u:.9,mood:3},{u:.5,mood:4},{u:.2,hop:.4}]){
   const B=draw(k,stage,sp,pose);assert.equal(B.length,48*48)
   for(const c of new Set(B))assert.ok(!c||/^#[0-9a-f]{6}$/.test(P[c]),miniLines[i][0])
  }
  // Eyes stay visible, whatever is worn or held.
  for(let f=0;f<FRAMES;f++)assert.ok(draw(k,stage,sp,{u:f/FRAMES}).includes(6),miniLines[i][0]+' '+stage)
  if(stage===2)looks.add(JSON.stringify([sp.body,sp.parts,sp.extra,miniLines[i][5]]))
 }
 assert.equal(looks.size,COMMON)
 const art=zeichne(miniPet(104,5,0),3)
 assert.ok(!/NaN|undefined/.test(art));assert.equal(art.match(/visibility="hidden"/g).length,FRAMES-1)
})
test('Every coat changes the colours of a Mini, the rainbow in every frame',()=>{
 const k=miniPet(108,9,0),sp=figure(k),white=palette(k,sp)
 for(const [coat,[farbe,akzent]] of Object.entries(coats))assert.notDeepEqual(palette({...k,coat,farbe,akzent},sp),white)
 assert.notDeepEqual(palette({...k,coat:'Regenbogen'},sp,90),palette({...k,coat:'Regenbogen'},sp,0))
})
test('The secret draws within its palette in every frame',()=>{
 const k=miniPet(SECRET,5,0)
 for(const stage of [1,2,3])for(let f=0;f<TURNS;f++){const B=drawOrb(k,stage,{u:f/TURNS});assert.equal(B.length,ORB*ORB);assert.ok(B.every(c=>!c||orbColours[c]))}
 assert.ok(!/NaN|undefined/.test(zeichne(k,3)))
})
