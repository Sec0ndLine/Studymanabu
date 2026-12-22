import {test} from 'node:test'
import assert from 'node:assert/strict'
import {roll,breed,tidy,build,lineOf,sign,genesOf,features,bodies,SLOT,CLASSES,classOf,about} from '../public/werkstatt/genes.js'
import {draw,palette,G} from '../public/werkstatt/pixel.js'
import {miniPet,figure,COMMON} from '../public/werkstatt/life.js'
import {genome} from '../public/werkstatt/colony.js'
import fs from 'node:fs'
import {designPrompt,designSchema,fromDesign} from '../public/werkstatt/entwurf.js'
import {tipOf,isSword} from '../public/werkstatt/sword.js'
const card=(genes,seed)=>({seed,genes,farbe:genes.colour,akzent:genes.accent,temperament:genes.mad?'wild':'sanft'})
const seeds=n=>Array.from({length:n},(_,i)=>i*2654435761>>>0)

test('Thousands of spirits are all different and every body appears',()=>{
 const all=seeds(6000).map((s,i)=>roll(s,i))
 assert.equal(new Set(all.map(sign)).size,6000)
 // Also without counting proportions, seats and eyes
 const dressed=all.filter(g=>classOf(g)!=='waffe')
 assert.ok(new Set(dressed.map(g=>[g.body,...Object.keys(SLOT).map(s=>g[s])].join())).size>dressed.length*.75)
 // Every class appears about as often as intended
 for(const [id,[,share]] of Object.entries(CLASSES))assert.ok(Math.abs(all.filter(g=>classOf(g)===id).length/60-share)<3,id)
 assert.deepEqual([...new Set(all.map(g=>g.body))].sort(),[...bodies].sort())
 assert.deepEqual(roll(99),roll(99))
})
test('Rules hold for new spirits and for children',()=>{
 const all=seeds(2500).map((s,i)=>roll(s,i)),kids=all.slice(0,1200).map((g,i)=>breed([g,all[i+1200]],i*77+1))
 for(const g of [...all,...kids]){
  assert.deepEqual(tidy(g),g) // nothing left to clean up
  for(const [slot,parts] of Object.entries(SLOT))assert.ok(!g[slot]||parts.includes(g[slot]),slot+' '+g[slot])
  if(g.body==='cloud'){assert.ok(!g.feet&&!g.tail&&!g.hand);assert.equal(g.air==='storm',g.mad)}
  else assert.ok(!['rain','storm'].includes(g.air))
  if(['hat','mushcap','helmet','nightcap'].includes(g.top))assert.equal(g.ears,'')
  if(g.hand&&g.hand!=='openbook')assert.ok(!['wings','butterfly','batwings'].includes(g.back))
  // Plain bodies need more to wear, the others are told apart by their shape
  assert.ok(features(g)>=(classOf(g)==='wunder'?2:1),sign(g))
  const line=lineOf(g);assert.equal(line.length,7);assert.ok(line.every(v=>v&&!/undefined/.test(v)),line.join())
 }
})
test('One new spirit in six is white like the first ghosts, and stays white',()=>{
 const cards=seeds(3000).map(s=>genome(s)),white=cards.filter(k=>k.genes?.white)
 assert.ok(Math.abs(white.length/3000-.8/6)<.025,String(white.length/3000))
 assert.ok(white.filter(k=>'egg drop box cap sheet pear round flame'.split(' ').includes(k.genes.body)).length/white.length>.5)
 for(const k of white){assert.ok(!k.coat);const P=palette(k,figure(k));assert.equal(P[1],'#ffffff');assert.deepEqual(tidy(k.genes),k.genes);assert.equal(lineOf(k.genes)[3],'White Edition')}
 assert.ok(white.slice(0,50).every((k,i)=>breed([k.genes,white[i+50].genes],i).white))
})
test('Children mostly wear what their parents had, and never copy one of them',()=>{
 let own=0,all=0
 for(let i=0;i<800;i++){
  const a=roll(i*31+1),b=roll(i*57+9),c=breed([a,b],i)
  assert.ok([a.body,b.body].includes(c.body));assert.ok(sign(c)!==sign(a)&&sign(c)!==sign(b))
  for(const s of Object.keys(SLOT))if(c[s]){all++;if(a[s]===c[s]||b[s]===c[s])own++}
 }
 assert.ok(own/all>.6,String(own/all))
 for(let i=0;i<COMMON;i++){const k=miniPet(i,i+5,0),g=genesOf(k,figure(k));assert.ok(build(breed([g,roll(i)],i)).body)}
})
test('Every body shows its face in all stages and moods, and stays inside the picture',()=>{
 const seen={}
 for(const seed of seeds(9000)){
  const g=roll(seed);if((seen[g.body]=(seen[g.body]||0)+1)>14)continue
  const k=card(g,seed),sp=build(g),P=palette(k,sp)
  for(const stage of [1,2,3])for(const pose of [{u:0},{u:.31},{u:.62,shut:true},{u:.8,mood:1},{u:.2,mood:2},{u:.5,mood:3},{u:.4,hop:.4}]){
   const B=draw(k,stage,sp,pose);assert.equal(B.length,G*G)
   for(const c of new Set(B))assert.ok(!c||/^#[0-9a-f]{6}$/.test(P[c]),g.body+' colour '+c)
   const count=c=>B.reduce((n,v)=>n+(v===c),0)
   assert.ok(count(6)>=(g.face==='oneeye'?3:2),'left eye '+sign(g)+' '+stage)
   if(!sp.parts.includes('oneeye')&&g.face!=='eyepatch')assert.ok(count(7)>=2,'right eye '+sign(g)+' '+stage)
   const body=count(1)+count(2)+count(3)+count(9)+count(10)+count(11)+count(12)+count(13)+count(14)+count(16)+count(17);assert.ok(body>30,sign(g))
  }
 }
 assert.equal(Object.keys(seen).length,bodies.length)
})
test('Rare cards are dressed more richly, but a hatching one looks the same',()=>{
 const showy=g=>['top','back','hand','air'].filter(s=>g[s]).length,mean=rank=>seeds(800).reduce((n,s)=>n+showy(roll(s,rank)),0)/800
 assert.ok(mean(6)>mean(3)&&mean(3)>mean(0))
 for(const s of seeds(400))assert.deepEqual(build(roll(s,6)).body,build(roll(s,0)).body)
})
test('A sword leaves the ground behind and has one clear tip',()=>{
 const swords=seeds(3000).map(s=>card(roll(s),s)).filter(isSword);assert.ok(swords.length>30)
 for(const k of swords.slice(0,40))for(const stage of [2,3]){
  const sp=build(k.genes),flat={...sp,look:{...sp.look,tilt:0}},B=draw(k,stage,flat,{only:'blade'}),[x,y]=tipOf(B)
  assert.ok(Math.abs(x-G/2)<3&&y>35,sign(k.genes)+' '+x+' '+y)
  assert.ok(!draw(k,stage,sp,{only:'ground'}).includes(6))
 }
})
test('Every body only offers parts that exist in that place',()=>{
 for(const body of bodies){const a=about(body);assert.ok(a.homes.length&&a.is&&a.name.length===2,body);for(const [slot,parts] of Object.entries(a.fits))for(const p of parts){
  assert.ok(SLOT[slot].includes(p),body+' '+slot+' '+p)
  const plain={v:1,body,world:a.homes[0],mad:false,eye:0,mouth:0,seat:7,tall:0,broad:0,cut:0,guard:0,tilt:0,...Object.fromEntries(Object.keys(SLOT).map(s=>[s,'']))}
  assert.equal(tidy({...plain,[slot]:p,mad:p==='storm'})[slot],p,body+' loses '+slot+' '+p)
 }}
})
test('Any answer of a language model becomes a valid spirit',()=>{
 const good={name:'Firnold',body:'knight',world:'winter',top:'plume',hand:'sword',air:'snow',color:'#dbe9f4',accent:'#6fb7e8',eye:2,mouth:2,tall:1,broad:0,mad:false}
 const d=fromDesign('<think>{"body":"cat"}</think>Gern! ```json\n'+JSON.stringify(good)+'\n```');assert.equal(d.name,'Firnold');assert.deepEqual(d.notes,[]);assert.equal(d.genes.hand,'sword')
 assert.equal(fromDesign('Ich kann das nicht.'),null)
 const r=(i,a)=>a[(i*7919+13)%a.length],junk=['','Quatsch',null,7,'WINGS','wings','<b>x</b>',[],{},true]
 for(let i=0;i<1500;i++){
  const o={name:r(i,['<img src=x>','Zoë','',null]),body:i%5?r(i,bodies):r(i,junk),world:r(i,junk),color:r(i,['#000000','rot','#12','#ff8800']),accent:r(i,junk),eye:r(i,[99,-3,'2','x']),mouth:r(i,junk),tall:r(i,junk),broad:9,mad:r(i,junk)}
  for(const [s,parts] of Object.entries(SLOT))o[s]=i%3?r(i+s.length,parts):r(i+s.length,junk)
  const {genes,name}=fromDesign(o,i);assert.deepEqual(tidy(genes),genes);assert.ok(!/[<>=]/.test(name))
  for(const [s,parts] of Object.entries(SLOT))assert.ok(!genes[s]||parts.includes(genes[s]))
  assert.ok(/^#[0-9a-f]{6}$/.test(genes.colour)&&genes.broad<=1&&genes.eye<=6);assert.equal(draw(card(genes,i),3,build(genes),{u:.2}).length,G*G)
 }
})
test('The prompt knows the whole kit, its examples are valid, and the file in docs is up to date',()=>{
 const p=designPrompt();for(const b of bodies)assert.ok(p.includes('- '+b+' ('),b)
 for(const part of Object.values(SLOT).flat())assert.ok(p.includes(part),part)
 const examples=p.split('\n').filter(l=>l.startsWith('{"name"'));assert.equal(examples.length,2);for(const e of examples)assert.deepEqual(fromDesign(e).notes,[],e)
 assert.deepEqual(designSchema().required.length,Object.keys(designSchema().properties).length)
 assert.equal(fs.readFileSync(new URL('../docs/geister-prompt.txt',import.meta.url),'utf8'),p+'\n',"Neu erzeugen: node -e \"import('./public/werkstatt/entwurf.js').then(e=>require('fs').writeFileSync('docs/geister-prompt.txt',e.designPrompt()+'\\\\n'))\"")
})
