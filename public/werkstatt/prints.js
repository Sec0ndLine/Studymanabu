import {imprint} from './edition.js'
// Locked artwork coordinates for edition 1. Motion and holography live on separate layers.
export function illustrate(c,k,framed=true,flames=true){
 const {key,style}=imprint(k)
 let n=key
 const rnd=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 const tau=2*Math.PI,{cos,sin}=Math
 const fill=(color)=>{c.fillStyle=color;c.fill()}
 function dot(x,y,r,color){c.beginPath();c.arc(x,y,r,0,tau);fill(color)}
 function path(d,color){c.fillStyle=color;c.fill(new Path2D(d))}
 function local(x,y,a,s,fn){c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);fn();c.restore()}
 function star(x,y,r,color){local(x,y,0,r,()=>path('M0 -1Q.05 -.06 .77 0Q.06 .06 0 1Q-.06 .06 -.77 0Q-.05 -.06 0 -1',color))}
 function ring(x,y,r,color,a=0,b=tau,w=1){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,a,b);c.stroke()
 }
 function gradient(x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 function glow(x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(x,y,r,g)
 }
 const bg=['#080c18','#191826','#0f0b22','#18141f','#091212','#100b21','#100d14','#222841'][style]
 c.save();c.scale(c.canvas.width/400,c.canvas.height/600)
 c.fillStyle=bg;c.fillRect(0,0,400,600)
 const warm=gradient(100,120,280,420,'#ff5773','#ffad73','#ffdd8e','#eb5068')
 function blossom(x,y,r,col){
  local(x,y,rnd()*tau,r,()=>{
   for(let j=0;j<9;j++){
    c.rotate(tau/9);path('M0 0C-.44 -.64 -.09 -1.03 .06 -.92Q.35 -.75 0 0',col)
   }
   dot(0,0,.145,bg);dot(0,0,.058,col)
  })
 }
 if(style===0||style===1){
  const X=200+rnd()*40-20,Y=style?358:290+rnd()*30
  for(let i=0;i<2300;i++){
   const y=rnd()*600,x=X+(rnd()-.5)*(45+260*rnd())+sin(y/59)*27
   dot(x,y,rnd()**6*1.6+.18,style?'#d8c6ff32':['#ff987344','#f84b763c','#ffda9870'][i%3])
  }
  if(!style){
   for(let j=0;j<6;j++){
    const r=73+j*18+rnd()*6
    c.setLineDash([1+rnd()*6,3+rnd()*9]);ring(X,Y,r,'#ffb88a90',rnd()*3,6.8,.85);c.setLineDash([])
    const a=rnd()*tau;dot(X+r*cos(a),Y+r*sin(a),2+rnd()*5,warm)
   }
   glow(X+33,Y-36,115,'#ff614383')
   for(let i=18;i<388;i+=6)dot(i,Y,1.1,warm)
   local(X,Y,rnd()*tau,1,()=>{dot(0,0,62,warm);dot(-8,8,56,bg);ring(0,0,62,'#ffce87')})
  }else{
   const gold='#eac78d'
   for(let j=0;j<5;j++){
    const r=115+j*26,X0=210+j*12,Y0=250+j*14
    ring(X0,Y0,r,gold+'91',2.2,4.55+rnd()*.55)
    const a=2.5+rnd()*2.2;star(X0+r*cos(a),Y0+r*sin(a),7+rnd()*13,gold)
   }
   ring(X-13,245,73,gold);c.setLineDash([2,5]);ring(X+34,289,90,'#9774ff',0,tau,2);c.setLineDash([])
   for(let j=0;j<15;j++){
    const x=X-93+rnd()*171,y=Y+Math.sqrt(10000-(x-X)**2),h=rnd()*140
    c.fillStyle='#7554af';c.fillRect(x,y-15,1,h);dot(x,y+h-15,2,'#9773f1')
   }
   dot(X,Y,100,'#6246a5');dot(X+21,Y-12,88,bg)
   local(X,0,0,1,()=>path('M0 87L12 154 6 216 15 270 3 322 7 401 0 533 -6 410 -13 339 -3 242 -8 146Z',gradient(0,90,4,500,'#404a84','#8070cc','#fffbdc','#454486')))
   ring(X+20,Y-12,85,'#ae86ed');glow(X,Y+30,70,'#e1caff99');star(X,Y+30,37,'#fffde6')
  }
 }else if(style===2||style===6){
  const heart=style===6
  if(heart){
   c.fillStyle='#114344'
   c.fillRect(198,45,4,510)
   path('M60 75Q185 55 200 118Q215 55 340 75Q231 80 200 150Q166 80 60 75M165 162H235L210 183 200 529 190 183Z','#102928')
  }
  for(let i=0;i<(heart?17:54);i++){
   const x=rnd()*400,y=heart?470+rnd()*154:rnd()*650
   const color=heart?'#133531':'hsl('+(245+rnd()*23)+' 53% '+(14+y*.045+rnd()*17)+'%)'
   local(x,y,rnd()*tau,.45+rnd(),()=>{
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(115,40,130,-75,57,-82);c.bezierCurveTo(4,-89,8,-35,39,-42);c.strokeStyle=color;c.lineWidth=2;c.stroke()
    for(let j=0;j<6;j++)local(14*j,-j*j*.56,j%2?.5:-1.3,1,()=>path('M0 0Q7 -18 50 -11Q29 -6 23 1Q11 7 0 0',color))
    blossom(0,0,18+rnd()*37,color)
   })
  }
  if(heart)path('M-3 590L141 374 145 376 322 108 419 -11 269 202 268 215 147 384 135 391Z','#dc321a9e')
 }else if(style===3){
  const type=key>>>9&3,p=rnd()*6
  for(let j=0;j<45;j++)for(let i=-1;i<30;i++){
   const x=i*15+(j%2)*7.5,y=j*14,f=x/400+.21*sin(y/81+p)+.27*rnd()
   if(f<.07)continue
   const col=gradient(0,-10,5,9,'#ffd9fc','#9676f6')
   local(x,y,f<.55?rnd()*3:0,Math.min(1,f*1.12),()=>{
    c.fillStyle=col
    if(type===0)dot(0,0,7,col)
    if(type===1)path('M0 -8 7 -4 7 4 0 8 -7 4 -7 -4Z',col)
    if(type===2)path('M-8 -7 8 0 -8 7Z',col)
    if(type===3)path('M-3 -7H3V-3H7V3H3V7H-3V3H-7V-3H-3Z',col)
   })
  }
 }else if(style===4){
  const jade='#8bc7ae',a=rnd()*.7
  for(let i=0;i<90;i++){
   const x=rnd()*400;c.fillStyle=jade+'20';c.fillRect(x,600*rnd(),.5,160*rnd())
  }
  for(let i=0;i<4;i++)local(i%2?400:0,i>1?600:0,[0,1,3,2][i]*Math.PI/2+a,.95,()=>{
   for(let j=0;j<5;j++){
    c.rotate(.31)
    path('M-10 0Q35 63 228 154Q95 106 54 102Q22 103 80 240Q-1 48 -10 0M58 93Q103 105 145 39Q117 91 123 119Z',jade+'aa')
   }
  })
  for(let j=0;j<30;j++)star(rnd()*400,rnd()*600,4+rnd()*26,jade+'b0')
  star(200,300,153,jade);star(200,300,62,bg);star(200,300,27,jade)
 }else if(style===5){
  glow(200,300,260,'#702aaeaa')
  for(let j=0;j<2;j++)local(j*400,j*600,j*Math.PI,1,()=>{
   for(let i=0;i<16;i++)local(i*29,612+rnd()*28,rnd()*.46-.23,.48+rnd()*.97,()=>{
    if(flames)path('M-50 0C-51 -66 49 -82 -21 -148Q47 -131 13 -67Q42 -74 40 -105Q84 -48 42 0Z',gradient(0,-145,0,0,'#ffd9fb','#ac61dc','#452271','#250f50'))
   })
   for(let i=0;i<9;i++)local(0,70*i,.45,.48+rnd()*.5,()=>flames&&path('M-10 0Q24 53 71 -23Q70 58 -19 78Z','#af70d3bd'))
  })
  for(let i=0;i<60;i++)star(rnd()*400,rnd()*600,rnd()*6,'#ffcafc')
  ring(200,300,64,'#dfafffaa');star(200,300,57,'#ffcbfc')
 }else{
  const a=rnd()*6,b=rnd()*5
  // Nested waves bend the thin mineral seams. Interpolate the nacre palette in RGB.
  const pal=[[22,23,48],[70,71,103],[160,180,216],[129,243,250],[235,149,245],[255,194,163],[255,244,226],[165,176,206],[87,113,147],[32,35,60],[22,23,48]]
  const W=c.canvas.width,H=c.canvas.height,pixels=c.createImageData(W,H)
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   let x=i/W*5,y=j/H*7
   for(let h=1;h<=4;h++){
    x+=.68*sin(h*y+a+.32*cos(h*x))/h
    y+=.63*cos(h*x+b+.22*sin(h*y))/h
   }
   const v=x*.41+y*.67+sin(x*1.6+y)*.34
   const value=(10+4.8*sin(4*v)+.8*sin(10*v)+.52*cos(19*v)+.25*sin(56*v))%10
   const lo=Math.floor(value),f=value-lo,p=(j*W+i)*4
   const light=12*sin(110*v)+6*rnd()+19*cos(x*2-y)
   for(let z=0;z<3;z++)pixels.data[p+z]=pal[lo][z]*(1-f)+pal[lo+1][z]*f+light
   pixels.data[p+3]=255
  }
  c.putImageData(pixels,0,0)
 }
 c.restore()
 if(framed)border(c,k)
}
// The frame stays put while the artwork below it moves.
export function border(c,k){
 const {key,style}=imprint(k)
 c.save();c.scale(c.canvas.width/400,c.canvas.height/600)
 // A fine-grained constellation encodes the full print key without a visible serial.
 for(let i=0;i<32;i++){c.beginPath();c.arc(45+i*10,559-((key>>>i)&1)*5,1.2,0,2*Math.PI);c.fillStyle='#ffefcc96';c.fill()}
 c.strokeStyle=style===6?'#ead9b9':'#ffe6c371';c.lineWidth=style===6?13:1;c.strokeRect(7,7,386,586)
 c.restore()
}
