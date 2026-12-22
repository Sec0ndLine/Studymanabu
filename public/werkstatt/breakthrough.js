import {hues} from './life.js'
// A new card breaks one wall per rank, bursts into ribbons of light and is reborn in its real rank.
const {PI,sin,cos,min,max,hypot,exp,atan2,floor}=Math,TAU=PI*2
const clamp=x=>min(1,max(0,x)),span=(t,a,b)=>clamp((t-a)/(b-a)),out=x=>1-(1-x)**3,soft=x=>x*x*(3-2*x)
const spring=x=>x<=0?0:x>=1?1:1+2.2*(x-1)**3+1.2*(x-1)**2
const jitter=(n,s)=>sin(n*1.7+s*9.1)*.6+sin(n*2.9+s*4.3)*.4
const toss=(i,k)=>{const x=sin(i*127.1+k*311.7)*43758.5453;return x-floor(x)}
const ANGLE=.64,HOLD=70,SWIRL=1850,NOSE=.2,PALE='#e8eef5'
/** All moments in milliseconds after the egg has burst. */
export function plan(rank){
 const walls=Array.from({length:rank},(_,i)=>560+i*380),impact=(walls.at(-1)??260)+900,reunion=impact+HOLD+SWIRL
 return {walls,impact,reunion,end:reunion+950}
}
export const ribbons=rank=>2+max(1,rank)
/** Length everything is measured in, so that narrow windows still show the whole flight. */
export const unit=(w,h)=>min(w*.8,h)
/** Course of one ribbon: straight ahead, then a bend, then a spiral home. s runs from 0 to 1. */
export function path(i,s,{rank,x,y,u}){
 const n=ribbons(rank),side=i%2?1:-1,a=(i*.6180339+.21)%1,b=(i*.7548777+.4)%1
 const away=out(clamp(s/.42)),home=soft(span(s,.4,1)),r=(NOSE*u+(.2+.1*a)*u*away)*(1-home)
 const turn=-ANGLE+(i/(n-1)-.5)*.62*away+side*(3.4+2.1*a)*span(s,.16,1)**1.7
 const sway=sin(PI*clamp((s-.2)/.8))**2*.05*u,q=TAU*(b+s*1.6)*side
 return [x+cos(turn)*r*(1+.25*away*(1-home))+cos(q)*sway,y+sin(turn)*r*(1-.26*away*(1-home))+sin(q)*sway]
}
/**
 * Draws the flight over the whole window. `flyer` is the card during the flight, `born(size,turn)`
 * places the real card after the reunion. draw(t) depends on t only; stop() removes every trace.
 */
export function breakthrough({rank,dialog,stage,flyer,reveal,born}){
 const p=plan(rank),ax=cos(ANGLE),ay=-sin(ANGLE)
 const layer=cls=>{const v=document.createElement('canvas');v.className='flightLayer '+cls;v.setAttribute('aria-hidden','true');dialog.append(v);return v.getContext('2d')}
 const H=layer('flightBack'),V=layer('flightFront')
 let W,E,U,X,Y,tiles=[],open=false
 const tone=i=>i<0?PALE:hues[i]
 function size(){
  const d=min(2,devicePixelRatio||1),r=stage.getBoundingClientRect()
  W=innerWidth;E=innerHeight;U=unit(W,E);X=r.x+r.width/2;Y=r.y+r.height/2
  for(const c of [H,V]){c.canvas.width=W*d;c.canvas.height=E*d;c.setTransform(d,0,0,d,0,0)}
 }
 // The page behind the dialog is pushed by the wave. Own properties, so existing transforms stay intact.
 function settle(){for(const v of tiles)v.node.style.translate=v.node.style.rotate=''}
 function collect(){
  settle();tiles=[]
  for(const node of document.querySelectorAll('#sidebar>*,.havenHead,.havenInvite,.havenRow,.folio,dialog.future>*')){
   const r=node.getBoundingClientRect()
   if(r.width&&r.bottom>0&&r.top<E)tiles.push({node,dx:r.x+r.width/2-X,dy:r.y+r.height/2-Y})
  }
 }
 const resized=()=>{settle();size();collect()}
 size();collect();addEventListener('resize',resized);dialog.classList.add('flight')
 // Ring across the line of flight: the near half passes in front of the card, the far half behind it.
 function ring(x,y,r,color,alpha,width){
  if(r<=0||alpha<=.004)return
  for(const [c,from] of [[V,PI/2],[H,-PI/2]]){
   c.save();c.translate(x,y);c.rotate(-ANGLE);c.globalAlpha=clamp(alpha);c.lineWidth=width;c.beginPath();c.ellipse(0,0,r*.56,r,0,from,from+PI)
   c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=width*5;c.stroke();c.shadowBlur=0;c.lineWidth=width*.45;c.strokeStyle='#fff';c.stroke();c.restore()
  }
 }
 function circle(x,y,r,width,color,alpha){
  if(alpha<=0||r<=0)return
  V.save();V.globalAlpha=alpha;V.strokeStyle=color;V.lineWidth=width;V.beginPath();V.arc(x,y,r,0,TAU);V.stroke();V.restore()
 }
 function bloom(x,y,r,color,alpha){
  if(alpha<=0||r<=0)return
  const g=V.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.28,color);g.addColorStop(1,color+'00')
  V.save();V.globalAlpha=alpha;V.fillStyle=g;V.fillRect(x-r,y-r,2*r,2*r);V.restore()
 }
 // Ribbon of light, pointed at the tail and round at the head.
 function ribbon(f,from,to,width,color,alpha=1){
  if(to<=from||alpha<=0)return
  const N=28,pts=Array.from({length:N+1},(_,j)=>f(from+(to-from)*j/N)),left=[],right=[]
  pts.forEach(([x,y],j)=>{
   const [x1,y1]=pts[max(0,j-1)],[x2,y2]=pts[min(N,j+1)],l=hypot(x2-x1,y2-y1)||1,d=width/2*(j/N)**.8,nx=-(y2-y1)/l*d,ny=(x2-x1)/l*d
   left.push([x+nx,y+ny]);right.unshift([x-nx,y-ny])
  })
  const shape=new Path2D(),tip=new Path2D(),[hx,hy]=pts[N]
  for(const [x,y] of [...left,...right])shape.lineTo(x,y)
  shape.closePath();tip.arc(hx,hy,width/2,0,TAU)
  V.save();V.globalAlpha=clamp(alpha);V.shadowColor=color;V.shadowBlur=width*2.6;V.fillStyle=color;V.fill(shape);V.fill(tip)
  V.shadowBlur=0;V.globalAlpha=clamp(alpha)*.92;V.fillStyle='#fff';V.fill(shape);V.fill(tip);V.restore()
 }
 // A spark that splits off and curls up. q runs from 0 to 1.
 function spark(x,y,angle,curl,far,q,color,width=4){
  if(q<=0||q>=1)return
  ribbon(v=>{const l=out(clamp(v))*far,a=angle+curl*v*v;return [x+cos(a)*l,y+sin(a)*l]},max(0,q-.34*(1-q*.6)),q,width*(1-q*.75),color,1-span(q,.7,1))
 }
 function meteors(t,alpha){
  const way=hypot(W,E)*1.1
  for(let i=0;i<7&&alpha>0;i++){
   const a=toss(i,4),b=(i+.5)/7,q=(t/(620+500*a)+b)%1,side=(b-.5)*E*1.5+(i%2?.12:-.12)*E,s=(.07+.08*a)*U,w=4+4*a
   const x=X+ax*(.5-q)*way-ay*side,y=Y+ay*(.5-q)*way+ax*side,g=H.createLinearGradient(x,y,x+ax*s,y+ay*s)
   g.addColorStop(0,'#ffffffb0');g.addColorStop(1,'#ffffff00')
   H.save();H.globalAlpha=alpha*(.35+.5*a);H.strokeStyle=g;H.lineWidth=2+2*a;H.beginPath();H.moveTo(x,y);H.lineTo(x+ax*s,y+ay*s);H.stroke()
   H.translate(x,y);H.rotate(t/160+i);H.fillStyle='#fff';H.fillRect(-w/2,-w/2,w,w);H.restore()
  }
 }
 function draw(t){
  for(const c of [H,V])c.clearRect(0,0,W,E)
  const after=t>=p.impact,u=after?max(0,t-p.impact-HOLD):0,v=t-p.reunion
  const broken=p.walls.filter(m=>t>=m).length,color=v>=0?hues[rank]:tone(broken-1)
  // Trembling grows in front of the last wall and dies away behind it.
  const strain=after?0:span(t,260,p.impact)**2,shake=after?exp(-u/210):strain*.22
  let x=X+jitter(t/14,1)*shake*.032*U,y=Y+jitter(t/14,2)*shake*.032*U
  for(const m of p.walls)if(t>m){const z=exp(-(t-m)/90)*span(t-m,0,30)*.045*U;x-=ax*z;y-=ay*z}
  const nx=x+ax*NOSE*U,ny=y+ay*NOSE*U,px=X+ax*NOSE*U,py=Y+ay*NOSE*U
  // Light piles up before the wall; the shock wave sweeps it away.
  const light=.34*(after?1-span(u,0,900):span(t,200,p.impact)**1.5)
  if(light>.003){
   H.save();H.globalAlpha=light;H.fillStyle=color;H.beginPath();H.rect(0,0,W,E)
   if(after){const r=out(span(u,0,620))*U*1.5;H.translate(px,py);H.rotate(-ANGLE);H.moveTo(r*.6,0);H.ellipse(0,0,r*.6,r,0,0,TAU)}
   H.fill('evenodd');H.restore()
  }
  meteors(t,span(t,200,500)*(1-span(v,-500,0)))
  const beam=span(t,60,340)*(1-soft(span(u,30,330)))
  if(beam>0){
   const far=hypot(W,E)*1.2*out(span(t,60,420))+1
   H.save();H.translate(nx,ny);H.rotate(-ANGLE)
   for(const [b,f,a] of [...Array.from({length:14},(_,i)=>[.1*(1-i/14)**1.5+.014,color,.045]),[.016,color,.85],[.008,'#ffffff',1]]){
    const d=b*U*(1+.12*jitter(t/30,b*99))*beam,g=H.createLinearGradient(-far,0,0,0);g.addColorStop(0,f+'00');g.addColorStop(.45,f);g.addColorStop(1,f)
    H.globalAlpha=a*beam;H.fillStyle=g;H.beginPath();H.moveTo(0,0);H.quadraticCurveTo(-.12*U,-d,-.35*U,-d);H.lineTo(-far,-d*1.3);H.lineTo(-far,d*1.3);H.lineTo(-.35*U,d);H.quadraticCurveTo(-.12*U,d,0,0);H.fill()
   }
   H.restore()
   const beat=330-130*strain
   for(let i=0;i<3;i++){const q=((t/beat+i)%3)/3;ring(nx-ax*q*.17*U,ny-ay*q*.17*U,(.02+.09*q)*U,color,(1-q)*.9*beam,1.6)}
  }
  ;[...p.walls,p.impact].forEach((m,j)=>{
   const wait=m-t
   if(wait>0&&wait<700){const near=1-wait/700,d=NOSE*U+wait*.0011*U;ring(X+ax*d,Y+ay*d,(.2+.03*near)*U,tone(j),near*.5,1.2)}
   if(wait>0||m===p.impact)return
   ring(px+ax*wait*.0007*U,py+ay*wait*.0007*U,(.2+.5*out(span(-wait,0,520)))*U,tone(j),1-span(-wait,60,520),2.4)
   for(let i=0;i<3+(j>2);i++){const side=i%2?1:-1;spark(X+ax*NOSE*.7*U,Y+ay*NOSE*.7*U,-ANGLE+side*(.75+.5*(i>>1)+.1*j),side*(2+.5*i),(.3+.07*i)*U,-wait/(720+90*i),tone(j),6)}
  })
  if(after&&v<420){
   bloom(px,py,.3*U,color,(1-span(t-p.impact,40,260))*.8)
   ring(px,py,out(span(u,0,620))*U*1.5,color,(1-span(u,200,620))*.55,2)
   ring(px,py,(.06+.5*out(span(u,50,760)))*U,color,span(u,40,160)*(1-span(u,480,1000)),5)
   ring(px,py,(.03+.15*out(span(u,110,700)))*U,color,span(u,100,130)*(1-span(u,350,850)),2)
   V.save()
   // Disc of dust across the line of flight, splinters thrown backwards.
   if(u>0&&u<800)for(let i=0;i<420;i++){
    const a=toss(i,1),b=toss(i,2),c=toss(i,3),d=(a*2-1)*out(span(u,0,620))*.95*U,e=(b+c-1)*(.02+.05*span(u,0,620))*U-span(u,0,900)*.12*U*c
    V.globalAlpha=(1-span(u,120,520+260*c))*(.35+.6*b);V.fillStyle=i%4?color:'#fff';V.fillRect(px-ay*d+ax*e,py+ax*d+ay*e,1.3+c*1.8,1.3+c*1.8)
   }
   for(let i=0;i<70&&u>0;i++){
    const a=toss(i,5),b=toss(i,6),w=-ANGLE+PI+(a-.5)*2.6,d=out(span(u,0,500+700*b))*(.15+b*.65)*U,alpha=1-span(u,200,600+600*b)
    if(alpha<=0)continue
    const l=(1-span(u,0,600))*.06*U+2,sx=px+cos(w)*d,sy=py+sin(w)*d
    V.globalAlpha=alpha;V.strokeStyle=i%3?color:'#fff';V.lineWidth=1+a*2;V.beginPath();V.moveTo(sx,sy);V.lineTo(sx-cos(w)*l,sy-sin(w)*l);V.stroke()
   }
   V.restore()
   const n=ribbons(rank),at={rank,x:X,y:Y,u:U}
   for(let i=0;i<n&&u>0;i++){
    const late=i*.012,head=clamp((u/SWIRL-late)/(1-late))
    ribbon(s=>path(i,s,at),max(0,head-.27+.14*span(head,.75,1)),head,(13-n*.5)*(1-.35*span(head,.8,1)),color,1-span(v,0,60))
    ;[.36,.55,.73].forEach((bend,j)=>{
     const s=bend+(i*.37%1)*.1,q=(head-s)*SWIRL
     if(q<=0)return
     const [x1,y1]=path(i,s,at),[x2,y2]=path(i,s+.01,at),side=(i+j)%2?1:-1
     circle(x1,y1,(.012+.04*out(span(q,0,420)))*U,7*(1-span(q,0,420))+.5,'#fff',.3*(1-span(q,150,460)))
     spark(x1,y1,atan2(y2-y1,x2-x1)+side*.5,side*2.6,.17*U,q/620,color,5)
    })
   }
  }
  const pull=span(v,-260,0)
  if(pull>0)bloom(X,Y,(.1+.3*span(v,0,120))*U*pull,color,pull*.85*(1-span(v,60,320)))
  if(v>0){
   circle(X,Y,(.08+.62*out(span(v,0,800)))*U,.11*U*(1-out(span(v,0,700)))+1.5,color,.75*(1-span(v,250,900)))
   circle(X,Y,(.05+.42*out(span(v,90,900)))*U,3,'#fff',span(v,90,110)*.5*(1-span(v,300,880)))
   const n=6+rank*2
   for(let i=0;i<n;i++){const a=toss(i,7),side=i%2?1:-1;spark(X,Y,TAU*i/n+a,side*(1.3+a),(.36+.22*a)*U,v/(650+280*a),color,6)}
  }
  // The card itself
  const size=span(t,0,260)<1?spring(span(t,0,260)):1-soft(span(u,0,130)),hit=after&&t<p.impact+HOLD
  const scale=.3*U/max(1,flyer.offsetHeight),slant=90-ANGLE*180/PI
  flyer.style.visibility=after&&size<=.01?'hidden':'visible';flyer.style.setProperty('--foil',color)
  flyer.style.transform=`translate(-50%,-50%) translate(${x-X}px,${y-Y}px) rotate(${slant+jitter(t/15,5)*shake*3}deg) scale(${scale*size*(hit?1.1:1)},${scale*size*(hit?.84:1+.06*strain)})`
  if(v>=0){
   if(!open){open=true;reveal()}
   born(out(span(v,0,200))*(.4+.6*spring(span(v,0,620))),slant*(1-spring(span(v,0,620))))
  }
  for(const q of tiles){
   const d=hypot(q.dx,q.dy)||1
   let push=0
   for(const [since,force] of [[u-d/2.1,20],[v-d/2.1,13]])if(after&&since>0)push+=exp(-since/170)*sin(since/42)*force*(1-.5*clamp(d/1400))
   const still=Math.abs(push)<.05
   q.node.style.translate=still?'':`${q.dx/d*push}px ${q.dy/d*push}px`;q.node.style.rotate=still?'':push*.07+'deg'
  }
 }
 function stop(){
  removeEventListener('resize',resized);settle();tiles=[]
  H.canvas.remove();V.canvas.remove();flyer.remove()
 }
 return {draw,stop,end:p.end}
}
