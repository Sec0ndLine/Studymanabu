// The library as a place: the camera drives from the subjects into a folder and on to the sheet.
// Display only. It reads folders and documents and opens them, it never changes them.
import { t as _t, T as _T } from './i18n.js';
import {h} from './ui.js'
import * as S from './store.js'
import * as KB from './kb.js'
import {plain} from './markup.js'
const {min,max,abs,ceil,floor,exp,log}=Math
const cl=x=>min(1,max(0,x)),span=(t,a,b)=>cl((t-a)/(b-a)),ease=x=>x<.5?4*x**3:1-(-2*x+2)**3/2
export const WORLD={x:0,y:0,w:1000,h:600}
const FOLDER=300/260,SHEET=86/92
// Equal tiles that use the area best, from left to right.
export function grid(n,area,ratio,most=Infinity,centre=false,gap=.08){
 if(!n)return[]
 let best={w:0}
 for(let cols=1;cols<=n;cols++){
  const rows=ceil(n/cols),w=min(area.w/(cols+(cols-1)*gap),area.h*ratio/(rows+(rows-1)*gap),most)
  if(w>best.w+1e-9)best={w,cols}
 }
 const {w,cols}=best,H=w/ratio,step=w*(1+gap),down=H+w/ratio*gap,rows=ceil(n/cols)
 const left=centre?area.x+(area.w-step*cols+w*gap)/2:area.x,top=centre?area.y+(area.h-down*rows+H*gap)/2:area.y
 return Array.from({length:n},(_,i)=>({x:left+i%cols*step,y:top+floor(i/cols)*down,w,h:H}))
}
export const fit=(r,W,H,pad)=>({x:r.x+r.w/2,y:r.y+r.h/2,z:min((W-2*pad)/r.w,(H-2*pad)/r.h)})
// The zoom grows evenly to the eye, and the target stays on a straight line while it does.
export function travel(a,b,e){
 if(e>=1)return b
 const z=exp(log(a.z)+(log(b.z)-log(a.z))*e),k=abs(b.z-a.z)<1e-6?e:(1/a.z-1/z)/(1/a.z-1/b.z)
 return{z,x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}
}
// Neighbours of the chosen tile move aside, so the gaps open as on a drive forward.
export const aside=(r,f,t)=>[(r.x+r.w/2-f.x-f.w/2)*.45*t,(r.y+r.h/2-f.y-f.h/2)*.45*t]
export function place(node,rect=WORLD,top=true,inner=false){
 node.rect=rect
 const kids=node.kids
 if(!kids)return node
 const u=rect.w/300,area=top?{x:rect.x+30,y:rect.y+30,w:rect.w-60,h:rect.h-60}:{x:rect.x+14*u,y:rect.y+(inner?84:52)*u,w:rect.w-28*u,h:rect.h-(inner?98:66)*u} // a folder inside a folder needs more room for its name
 const folders=kids.every(k=>k.kids)
 grid(kids.length,area,folders&&top?FOLDER:SHEET,top?folders?420:230:rect.w*(folders?kids.length===1?.7:.44:.3),top).forEach((r,i)=>place(kids[i],kids[i].kids&&!(folders&&top)?{...r,h:min(r.h,r.w/FOLDER)}:r,false,!top))
 return node
}
export function library(){
 const seen=new Set()
 const node=n=>{
  if(!KB.isFolder(n))return{id:n.id,title:KB.titleOf(n.id),board:KB.isBoard(n)}
  seen.add(n.id)
  return{id:n.id,title:KB.titleOf(n.id),color:n.color||'amber',kids:KB.sideItems(n.id).filter(k=>!seen.has(k.id)).map(node)}
 }
 const all=KB.sideItems(null).map(node),folders=all.filter(n=>n.kids),loose=all.filter(n=>!n.kids)
 if(folders.length&&loose.length)folders.push({id:'~loose',title:_t('Ohne Ordner'),color:'gray',kids:loose})
 return place({id:'~root',title:_t('Bibliothek'),kids:folders.length?folders:loose})
}
const files=n=>n.kids.reduce((sum,k)=>sum+(k.kids?files(k):1),0)
let left=null
export function shelf(app){
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches
 const canvas=h('canvas',{tabindex:'0',role:'application','aria-label':_t('Bibliothek als Überblick. Pfeiltasten wählen, Eingabe öffnet, Escape geht zurück.')}),c=canvas.getContext('2d')
 const crumbs=h('div',{class:'shelfPath'}),spoken=h('span',{class:'shelfSpoken','aria-live':'polite'}),stage=h('div',{class:'shelfStage'},canvas)
 const help=_t('Klick öffnet. Mausrad schaut hinein und wieder heraus.'),tip=h('small',{},help)
 const el=h('div',{class:'shelf'},stage,h('div',{class:'shelfFoot'},crumbs,tip),spoken)
 let root=library(),path=[],last=[],cam,from,since=-1e9,deep=[],deepFrom=[],over=null,raf=0,opening=null,wheel=0,colours={},size=[0,0]
 const sheets=new Map()
 const find=ids=>{const out=[];let n=root;for(const id of ids){n=n.kids?.find(k=>k.id===id);if(!n)break;out.push(n)}return out}
 const here=()=>path.at(-1)??root
 const trail=id=>{const walk=(n,way)=>{for(const k of n.kids||[]){if(k.id===id)return[...way,k];const deeper=walk(k,[...way,k]);if(deeper)return deeper}return null};return walk(root,[])}
 const view=n=>fit(n.rect,...size,n===root?6:n.kids?22:26)
 const draw=()=>raf||=requestAnimationFrame(paint)
 function palette(){
  const css=getComputedStyle(el),v=n=>css.getPropertyValue(n).trim()
  colours={back:v('--board'),tile:v('--panel'),line:v('--line'),ink:v('--ink'),soft:v('--ink-3'),board:v('--ic-board')}
  for(const k of ['amber','red','orange','green','teal','blue','violet','pink','gray'])colours[k]=v('--fc-'+k)||v('--fc-amber')
 }
 function label(){
  const step=(n,i)=>h('button',{type:'button',disabled:i===path.length,onclick:()=>go(path.slice(0,i))},n.title)
  crumbs.replaceChildren(...[root,...path].flatMap((n,i)=>i?[h('span',{'aria-hidden':'true'},'›'),step(n,i)]:[step(n,i)]))
 }
 function go(next,then=null){
  if(opening)return
  path=next;next.forEach((n,i)=>{if(last[i]!==n){last=next.slice();return}})
  from=cam&&{...cam};deepFrom=deep.slice();since=performance.now();over=null;tip.textContent=help;opening=then
  label();palette();draw()
 }
 const out=()=>path.length&&go(path.slice(0,-1))
 function open(n){left=n.id;if(here()===n)return app.open(n.id);go(trail(n.id)??path,()=>app.open(n.id))}
 function enter(n,look){
  if(n.kids||look)go([...path,n])
  else open(n)
 }
 const content=n=>{
  if(!sheets.has(n.id))sheets.set(n.id,n.board
   ?{items:S.itemsOf(n.id).filter(i=>i.w>0&&i.h>0).slice(0,80)}
   :{lines:S.childrenOf(n.id).slice(0,20).map(id=>plain(S.nodes.get(id)?.text||'').split('\n')[0].trim()).filter(Boolean).slice(0,6)})
  return sheets.get(n.id)
 }
 const screen=(r,dx=0,dy=0)=>[(r.x+dx-cam.x)*cam.z+size[0]/2,(r.y+dy-cam.y)*cam.z+size[1]/2,r.w*cam.z,r.h*cam.z]
 function hit([mx,my]){
  return here().kids?.find(k=>{const [x,y,w,q]=screen(k.rect);return mx>=x&&my>=y&&mx<=x+w&&my<=y+q})??null
 }
 function text(s,x,y,px,colour,alpha,weight,width){
  if(alpha<.02||px<3||width<px)return
  c.globalAlpha=cl(alpha);c.fillStyle=colour;c.font=weight+' '+px+'px system-ui';c.textBaseline='top'
  if(c.measureText(s).width>width){let a=0,b=s.length;while(a<b){const m=ceil((a+b)/2);c.measureText(s.slice(0,m)+'…').width<=width?a=m:b=m-1}s=s.slice(0,a).trimEnd()+'…'}
  c.fillText(s,x,y)
 }
 function tile([x,y,w,q],fill,line,round,alpha){
  if(x>size[0]||y>size[1]||x+w<0||y+q<0||alpha<.01)return false
  c.globalAlpha=alpha;c.beginPath();c.roundRect(x,y,w,q,round);c.fillStyle=fill;c.fill();c.strokeStyle=line;c.lineWidth=1.2;c.stroke()
  return true
 }
 function sheet(n,b,alpha,colour,hot){
  const z=b[2]/86,[x,y]=b,pad=7*z,bar=n.board?colours.board:colour
  if(!tile(b,hot?'#ffffff':'#f6f0e5',hot?bar:'#00000026',max(2,min(14,3*z)),alpha))return
  if(b[2]<9)return
  // Titles on small sheets grow a little early, so they can be read as soon as a folder is open.
  const big=min(34,7.4*z+5*span(b[2],38,60)*(1-span(z,1.2,2.2))),read=span(big,6.5,9)
  c.globalAlpha=alpha;c.fillStyle=bar;c.fillRect(x+pad,y+6*z,18*z,1.6*z)
  text(n.title,x+pad,y+11*z,big,'#2a2226',alpha*span(read,.4,1),700,b[2]-2*pad)
  c.globalAlpha=alpha*(1-span(read,0,.4));c.fillStyle='#8d8488';c.fillRect(x+pad,y+13*z,min(60,18+n.title.length*1.6)*z,3*z)
  const {lines,items}=content(n)
  if(items){
   if(!items.length)return
   const x1=min(...items.map(i=>i.x)),y1=min(...items.map(i=>i.y)),x2=max(...items.map(i=>i.x+i.w)),y2=max(...items.map(i=>i.y+i.h)),k=min(72*z/(x2-x1),58*z/(y2-y1))
   for(const i of items){c.globalAlpha=alpha*(i.type==='frame'?.16:.55);c.fillStyle=bar;c.beginPath();c.roundRect(x+pad+(i.x-x1)*k,y+27*z+(i.y-y1)*k,max(1,i.w*k),max(1,i.h*k),min(3*z,i.h*k/3));c.fill()}
   return
  }
  const px=min(20,3.1*z),clear=span(px,7,12)
  lines.forEach((s,m)=>{
   const at=y+(27+m*9.5)*z
   text(s,x+pad,at,px,m%2?'#5f555b':'#2a2226',alpha*clear,m%2?400:600,b[2]-2*pad)
   c.globalAlpha=alpha*(1-clear)*.55;c.fillStyle='#b3aaa8';c.fillRect(x+pad,at+.4*z,min(72,14+s.length*1.3)*z,2.2*z)
  })
 }
 function folder(n,b,alpha,level,hot){
  const u=b[2]/300,colour=colours[n.color]||colours.amber,inside=deep[level]||0,chosen=last[level-1]===n
  if(!tile(b,colours.tile,hot?colour:colours.line,max(3,min(22,12*u)),alpha))return false
  if(hot){c.globalAlpha=.1;c.fillStyle=colour;c.fill()}
  // A folder inside a folder is small: its name then gets the whole top of the tile in a size that can be read.
  const tight=u<.6&&b[2]>=44,px=tight?max(15*u,min(10.5,b[2]*.12+3)):min(28,15*u),pad=14*u,show=alpha*(chosen?1-inside:1),count=files(n),note=count+(count===1?_t(' Datei'):_t(' Dateien')),small=min(14,12*u)
  const top=tight?b[1]+max(3,(84*u-px)/2):b[1]+14*u+(22*u-px)/2,inset=tight?max(4,pad*.6):pad
  c.globalAlpha=alpha;c.fillStyle=colour;c.beginPath();c.roundRect(b[0]+inset,tight?top:b[1]+14*u,tight?2:5*u,tight?px:22*u,min(3,2*u));c.fill()
  c.font='500 '+small+'px system-ui'
  const room=small>7&&!tight?c.measureText(note).width+pad:0
  text(n.title,b[0]+inset+(tight?5:12*u),top,px,colours.ink,show*span(px,4,8),650,b[2]-inset*2-(tight?5:12*u)-room)
  if(room)text(note,b[0]+b[2]-room,b[1]+14*u+(22*u-small)/2,small,colours.soft,show,500,room)
  return true
 }
 function tree(n,level,dx,dy,alpha,chosen,colour){
  const focus=chosen?last[level]:null,t=deep[level]||0
  const kids=focus&&n.kids.includes(focus)?[...n.kids.filter(k=>k!==focus),focus]:n.kids
  for(const k of kids){
   const mine=k===focus,[mx,my]=focus&&!mine&&t?aside(k.rect,focus.rect,t):[0,0],a=alpha*(focus&&!mine?1-.75*t:1),b=screen(k.rect,dx+mx,dy+my)
   if(k.kids){if(folder(k,b,a,level+1,k===over)&&b[2]>26)tree(k,level+1,dx+mx,dy+my,a,mine,colours[k.color]||colours.amber)}
   else sheet(k,b,a,colour,k===over)
  }
 }
 function paint(now){
  raf=0
  if(!el.isConnected)return
  const box=stage.getBoundingClientRect(),d=min(2,devicePixelRatio||1),W=Math.round(box.width*d),H=Math.round(box.height*d)
  if(!W||!H)return
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  size=[box.width,box.height]
  // The world takes the shape of the window, so the folders use its full width.
  const wide=WORLD.h*max(.8,min(3,box.width/box.height))
  if(abs(root.rect.w-wide)>1){place(root,{...WORLD,w:wide});if(!from)cam=undefined}
  const goal=view(here()),e=still||!from?1:ease(span(now,since,since+820))
  cam=travel(from??goal,goal,e)
  for(let i=0;i<max(last.length,deepFrom.length);i++)deep[i]=(deepFrom[i]||0)+((path.length>i?1:0)-(deepFrom[i]||0))*e
  c.setTransform(d,0,0,d,0,0);c.globalAlpha=1;c.fillStyle=colours.back;c.fillRect(0,0,...size)
  tree(root,0,0,0,1,true,colours.gray)
  if(!root.kids.length)text(_t('Noch keine Dateien'),24,24,16,colours.soft,1,500,size[0])
  c.globalAlpha=1
  if(e<1)draw()
  else if(opening){const then=opening;opening=null;then()}
 }
 const point=e=>{const r=canvas.getBoundingClientRect();return[e.clientX-r.x,e.clientY-r.y]}
 const hover=n=>{if(n!==over){over=n;tip.textContent=n?.title??help;canvas.style.cursor=n||path.length?'pointer':'';draw()}}
 canvas.onpointermove=e=>cam&&hover(hit(point(e)))
 canvas.onpointerleave=()=>hover(null)
 canvas.onclick=e=>{
  if(!cam)return
  const n=hit(point(e))
  if(n)enter(n)
  else if(path.length&&!here().kids)open(here())
  else out()
 }
 const scroller=()=>el.closest('.view')
 canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||!cam)return
  const now=performance.now(),n=e.deltaY<0&&!(scroller()?.scrollTop>0)?hit(point(e)):null,back=e.deltaY>0&&path.length
  if(!n&&!back){if(!path.length||e.deltaY<0&&scroller()?.scrollTop>0)wheel=now;return}
  e.preventDefault()
  if(now-wheel<650)return
  wheel=now
  if(n)enter(n,true);else out()
 },{passive:false})
 canvas.onkeydown=e=>{
  const kids=here().kids||[],step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key]
  if(step&&kids.length){const i=kids.indexOf(over);over=kids[i<0?step>0?0:kids.length-1:(i+step+kids.length)%kids.length];spoken.textContent=over.title;draw()}
  else if(e.key==='Enter'){if(over)enter(over);else if(!here().kids)open(here())}
  else if(e.key==='Escape'&&path.length)out()
  else return
  e.preventDefault();e.stopPropagation()
 }
 const resize=new ResizeObserver(()=>{if(!el.isConnected)return;from=null;draw()})
 resize.observe(stage)
 const theme=new MutationObserver(()=>{palette();draw()})
 theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','style','class']})
 const off=S.onChange(info=>{
  if(info.source==='save'||!el.isConnected||opening)return
  const ids=path.map(n=>n.id),old=last.map(n=>n.id)
  const shape=root.rect;root=place(library(),shape);sheets.clear();path=find(ids);last=find(old);over=null;label();draw()
 })
 // Coming back from a document, the camera starts on its sheet and pulls out again.
 const way=left&&trail(left)
 left=null
 if(way){
  path=way.slice(0,-1);last=way
  requestAnimationFrame(()=>{
   if(!el.isConnected)return
   const box=stage.getBoundingClientRect();size=[box.width,box.height]
   place(root,{...WORLD,w:WORLD.h*max(.8,min(3,box.width/box.height))})
   cam=fit(way.at(-1).rect,...size,26);deep=way.map(()=>1);resize.unobserve(stage)
   go(way.slice(0,-1));setTimeout(()=>resize.observe(stage),900)
  })
 }
 label();requestAnimationFrame(()=>{palette();draw()})
 return{el,stop(){cancelAnimationFrame(raf);off();resize.disconnect();theme.disconnect()}}
}
