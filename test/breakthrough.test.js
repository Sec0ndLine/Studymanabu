import {test} from 'node:test'
import assert from 'node:assert/strict'
import {plan,path,ribbons,unit} from '../public/werkstatt/breakthrough.js'
test('Every rank has its own wall and the reveal comes last',()=>{
 for(let rank=0;rank<7;rank++){
  const p=plan(rank)
  assert.equal(p.walls.length+1,rank+1)
  const order=[...p.walls,p.impact,p.reunion,p.end]
  order.forEach((v,i)=>assert.ok(!i||v>order[i-1]))
  assert.ok(p.end<=6500)
 }
})
test('Walls never flash more than three times a second',()=>{
 const {walls,impact}=plan(6),all=[...walls,impact]
 all.forEach((v,i)=>assert.ok(!i||v-all[i-1]>334))
})
test('Ribbons leave the nose together, stay on screen and meet in the centre',()=>{
 assert.equal(ribbons(0),3);assert.equal(ribbons(6),8)
 for(const [w,h] of [[1280,800],[1920,1080],[900,900],[700,1000]])for(let rank=0;rank<7;rank++)for(let i=0;i<ribbons(rank);i++){
  const at=s=>path(i,s,{rank,x:w/2,y:h*.46,u:unit(w,h)})
  const [x0,y0]=at(0),[x1,y1]=at(1),[a,b]=path(0,0,{rank,x:w/2,y:h*.46,u:unit(w,h)})
  assert.ok(Math.hypot(x0-a,y0-b)<1);assert.ok(Math.hypot(x1-w/2,y1-h*.46)<1)
  for(let s=0;s<=1;s+=.02){const [x,y]=at(s);assert.ok(x>0&&x<w&&y>-h*.02&&y<h,`${w}x${h} ${rank}/${i}/${s}: ${x},${y}`)}
 }
})
