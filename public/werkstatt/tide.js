const images=new Map()
export function texture(src){
 if(!images.has(src)){
  const i=new Image()
  i.src=src
  images.set(src,i)
 }
 return images.get(src)
}
export function signature(look){
 return look.aura>=0?look.aura:look.body===4?17:look.body===1?4:-1
}
// Sprite origins are foot contacts, measured in the original PixelFX sheets.
export function mantle(c,id,t,front,moving=false,reduced=false,seed=0){
 const dark=id===4
 const img=texture(dark?'./werkstatt/black-hole.png':'./werkstatt/star-fall.png')
 if(!img.width)return false
 const [w,h,cols,x,y,s]=dark?[184,132,10,92,124,2.39]:[232,172,8,124,150,1.94]
 const clock=reduced?.88:t+(seed%23)*.019
 const frame=Math.floor(clock*30)%(dark?120:96)
 c.save()
 c.translate(0,77)
 if(!front){
  const light=c.createRadialGradient(0,0,1,0,0,148)
  light.addColorStop(0,dark?'#b380ffbc':'#f8f6cdcc')
  light.addColorStop(.58,dark?'#7635fe71':'#219dff80')
  light.addColorStop(1,'#4075ff00')
  c.save();c.scale(1,.27);c.fillStyle=light;c.fillRect(-150,-150,300,300);c.restore()
 }
 if((!dark||!front)&&frame<(dark?120:76)){
  c.save()
  if(front){
   c.beginPath();c.rect(-200,-14,400,55);c.clip()
   c.globalAlpha=.93
   c.globalCompositeOperation='lighter'
  }
  c.drawImage(img,frame%cols*w,Math.floor(frame/cols)*h,w,h,-x*s,-y*s+(dark?69:0),w*s,h*s)
  c.restore()
 }
 if(!dark){
  for(let i=0;i<3;i++){
   const u=(clock*.83+i/3)%1
   c.globalAlpha=(1-u)**2*.9
   c.beginPath();c.ellipse(0,0,38+u*99,9+u*23,0,front?0:Math.PI,front?Math.PI:Math.PI*2)
   c.strokeStyle=i===0?'#ffffdd':'#68eaff';c.lineWidth=3-u*2;c.stroke()
  }
 }
 for(let i=0;i<36;i++){
  const u=(clock*.41+i*.618)%1,a=i*31+clock*1.6+(dark?6*u*u:0)
  if((Math.sin(a)>0)!==front)continue
  const r=dark?167-u*87:91+22*Math.sin(i)
  const X=Math.cos(a)*r,Y=Math.sin(a)*r*.23-(dark?u*100:u*62)
  c.globalAlpha=Math.sin(Math.PI*u)*(moving?1:.76)
  c.fillStyle=dark?'#e7ccff':i%3?'#fff5b4':'#81ecff'
  c.fillRect(X,Y,2,2)
  if(i%4===0){c.fillRect(X-2,Y,6,1);c.fillRect(X,Y-3,1,8)}
 }
 c.restore()
 return true
}
const rim=[[108,620],[285,536],[489,480],[762,538],[918,622],[850,675],[511,811],[177,676]]
const water=[[175,697],[337,642],[408,662],[449,602],[551,620],[639,658],[711,632],[859,693],[511,832]]
export function wet(x,y){
 let hit=false
 for(let i=0;i<water.length;i++){
  const [a,b]=water[i],[p,q]=water[(i+1)%water.length]
  if((b>y)!==(q>y)&&x<a+(p-a)*(y-b)/(q-b))hit=!hit
 }
 return hit
}
export function edge(x,y){
 let inside=true,best=Infinity,closest
 for(let i=0;i<rim.length;i++){
  const [a,b]=rim[i],[p,q]=rim[(i+1)%rim.length],dx=p-a,dy=q-b
  if((y-b)*dx<(x-a)*dy)inside=false
  const u=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
  const X=a+u*dx,Y=b+u*dy,d=(x-X)**2+(y-Y)**2
  if(d<best){best=d;closest=[X,Y]}
 }
 return inside?[x,y]:closest
}
export function glide(f,a,b,speed,dt){
 const dx=a-f.x,dy=b-f.y,d=Math.hypot(dx,dy)
 const v=Math.min(d*7,speed*(wet(f.x,f.y)?.57:1))/Math.max(.001,d)
 const k=1-Math.exp(-dt*15)
 f.vx=((f.vx||0)*(1-k)+dx*v*k)
 f.vy=((f.vy||0)*(1-k)+dy*v*k)
 const [x,y]=edge(f.x+f.vx*dt,f.y+f.vy*dt)
 f.x=x;f.y=y
 return d<1.6
}
export function pond(c,img,t,figures,waves,dt,n){
 c.drawImage(img,0,0,1024,1024)
 const tau=2*Math.PI
 function light(x,y,r,color){
  const l=c.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r)
 }
 c.save()
 c.beginPath();for(const [x,y] of water)c.lineTo(x,y);c.closePath();c.clip()
 for(let y=600;y<834;y+=2){
  const offset=2.2*Math.sin(t*2+y*.18)+1.2*Math.sin(y*.39-t*3)
  c.drawImage(img,0,y,1024,2,offset,y,1024,2)
 }
 for(const f of figures){
  if(!wet(f.x,f.y))continue
  if(dt&&f.aura===17){
   const beat=Math.floor(((f.fx?.age?.()||t)+(f.v?.seed%23||0)*.019)*30)%96
   if(beat>=12&&beat<=45&&t>(f.impact||0)){
    waves.push([f.x+Math.sin(beat)*24,f.y,t]);f.impact=t+.26
   }
  }
  if(dt&&f.walking&&t>(f.wake||0)){waves.push([f.x,f.y,t]);f.wake=t+.21}
  if(f.aura===4||f.aura===17)light(f.x,f.y+18,89,f.aura===4?'#a56affaa':'#45caff99')
 }
 for(let i=waves.length-1;i>=0;i--){
  const [x,y,start]=waves[i],u=(t-start)/1.45
  if(u>=1){waves.splice(i,1);continue}
  c.globalAlpha=(1-u)**2;c.strokeStyle='#c1fcff';c.lineWidth=1.6
  c.beginPath();c.ellipse(x,y,9+64*u,3+22*u,0,0,tau);c.stroke()
 }
 c.restore()
 c.save();c.globalCompositeOperation='screen'
 light(558,279,218+20*Math.sin(t*.85),'#ffb04e44')
 for(const [x,y] of [[443,534],[776,599]])light(x,y,40+6*Math.cos(t*2+x),'#ffb529a0')
 if(n>=5)for(let i=0;i<6;i++)light(215+i*47,670-i*23,12,'#ffc554bb')
 for(let j=0;j<48;j++){
  const x=120+j*199%777,y=135+(j*121+t*(12+j%8))%519
  let X=x+25*Math.sin(t+j),Y=y
  for(const f of figures){
   if(f.aura!==4)continue
   const dx=X-f.x,dy=Y-f.y+70,d=Math.hypot(dx,dy)
   if(d>164)continue
   const k=(1-d/164)**2,a=k*3.1
   X=f.x+(dx*Math.cos(a)-dy*Math.sin(a))*(1-k)
   Y=f.y-70+(dx*Math.sin(a)+dy*Math.cos(a))*(1-k)
  }
  c.globalAlpha=.6+.34*Math.sin(j+t*2)
  c.beginPath();c.ellipse(X,Y,3.8,1.8,t+j,0,tau);c.fillStyle='#ffb3aa';c.fill()
 }
 c.restore()
}
